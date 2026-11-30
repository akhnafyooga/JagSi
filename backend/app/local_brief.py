"""Local-only, bounded language generation for Indonesian caregiver briefs."""
import json
import os
from functools import lru_cache
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
ROOT = Path(os.environ.get("JAGSI_LLM_ROOT", BACKEND / "data" / "llm")).resolve()
SYSTEM = ("Tulis ringkasan harian keluarga dalam poin. Pertahankan placeholder NAME dan FACTS. "
          "Dahulukan peringatan aktif. Sesuaikan langkah dengan sumber bacaan dan tanda LDL.")
MODEL_ID = "JagSi-Brief-Qwen-0.5B-LoRA-v1"


def plans(state):
    starts = ["- **Kabar NAME.** FACTS", "- **Catatan harian NAME.** FACTS"]
    if state["alert"]:
        ends = ["- **Langkah sekarang.** Segera cek keadaan NAME dan buka rincian peringatan."]
    else:
        limited = state["watch"] != "aktual"
        habits = (["Tanyakan bagaimana perasaan NAME sebelum merencanakan aktivitas hari ini.",
                   "Awali hari dengan menanyakan kabar NAME secara langsung."] if limited else
                  ["Catat aktivitas NAME saat jam mengambil bacaan agar hasilnya lebih mudah dibandingkan.",
                   "Tandai apakah NAME sedang duduk atau bergerak saat pengukuran."])
        meal = ("Jika sesuai dengan anjuran makan NAME, pilih tahu kukus atau pepes ikan sebagai "
                "pengganti daging berlemak. Bahas hasil LDL saat kontrol berikutnya."
                if state["ldl_high"] else
                "Ikuti anjuran makan yang sudah diberikan kepada NAME. Belum ada dasar untuk pantangan tambahan.")
        ends = [f"- **Kebiasaan hari ini.** {habit}\n- **Pilihan makan.** {meal}" for habit in habits]
    return [start + "\n" + end for start in starts for end in ends]


def inference_plans(state):
    """Combine independent wording choices while keeping all facts in verified slots."""
    openings = [
        "Kabar NAME hari ini",
        "Catatan harian NAME",
        "Yang perlu diketahui tentang NAME hari ini",
    ]
    if state["alert"]:
        return [
            f"- **{opening}.** FACTS\n- **Langkah sekarang.** ACTION"
            for opening in openings
        ]
    habits = (
        ["Mulai dari kondisi yang terlihat sekarang.", "Gunakan catatan jam sebagai konteks saat merencanakan kegiatan."]
        if state["watch"] == "aktual" else
        ["Mulai dengan menanyakan kabar NAME.", "Sesuaikan rencana dengan kondisi NAME hari ini."]
    )
    meals = (
        ["Untuk menu hari ini, pertimbangkan pilihan berikut.", "Jika sesuai dengan anjuran yang sudah diberikan, berikut contoh menunya."]
        if state["ldl_high"] else
        ["Berikut contoh menu sehari yang bisa disesuaikan.", "Butuh ide untuk tiga waktu makan? Berikut contohnya."]
    )
    return [
        f"- **{opening}.** FACTS\n- **Kebiasaan hari ini.** {habit} HABITS\n- **Pilihan makan.** {meal} MEALS"
        for opening in openings for habit in habits for meal in meals
    ]


def prompt(tokenizer, state):
    return tokenizer.apply_chat_template([
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": json.dumps(state, ensure_ascii=False)},
    ], tokenize=True, add_generation_prompt=True)


@lru_cache(maxsize=1)
def load_local():
    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer
    base = ROOT / "base"
    device = "cuda" if torch.cuda.is_available() else "cpu"
    tok = AutoTokenizer.from_pretrained(base, local_files_only=True)
    model = AutoModelForCausalLM.from_pretrained(base, local_files_only=True,
            torch_dtype=torch.bfloat16 if device == "cuda" else torch.float32).to(device)
    model = PeftModel.from_pretrained(model, ROOT / "adapter", local_files_only=True)
    return tok, model.eval()


def compose(state, wearer, facts, *, variant=0):
    """Constrained decoding over ONE blueprint. Same evidence in (same
    variant seed), same skeleton out. No greedy-vs-sampled split, so the
    worker can never serve a skeleton drawn for different evidence."""
    import torch
    tok, model = load_local()
    prefix = prompt(tok, state)
    candidates = inference_plans(state)
    rng = torch.Generator(device="cpu").manual_seed(variant)
    sequences = [(tok.encode(text, add_special_tokens=False) + [tok.eos_token_id], text)
                 for text in candidates]
    generated = []
    with torch.inference_mode():
        while len(sequences) > 1:
            position = len(generated)
            options = sorted({tokens[position] for tokens, _ in sequences})
            if len(options) == 1:
                token = options[0]
            else:
                ids = torch.tensor([prefix + generated], device=model.device)
                logits = model(ids).logits[0, -1]
                choices = logits[options].float().cpu()
                # Evidence-seeded draw: identical inputs always take the
                # same branch here. Exploration floor keeps an overconfident
                # adapter from collapsing every compatible skeleton to one.
                weights = .65 * torch.softmax(choices / 2, dim=0) + .35 / len(options)
                token = options[int(torch.multinomial(weights, 1, generator=rng))]
            generated.append(token)
            sequences = [(tokens, text) for tokens, text in sequences if tokens[position] == token]
    return sequences[0][1].replace("NAME", wearer).replace("FACTS", facts)