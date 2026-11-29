"""Offline JagSi evidence summary. Inputs belong to one verified device/person."""
import json
from pathlib import Path

MODEL = Path(__file__).with_name("summary_order.json")
KINDS = ("alert", "stale", "flagged", "watch", "lab", "simulated")


def summarize(*, lab_date=None, reviewed_rows=(), watch_time=None, readings=(),
              simulated=False, stale=False, active_alert=False):
    scores = json.loads(MODEL.read_text())["scores"]
    blocks = []
    if active_alert:
        blocks.append(("alert", "Ada peringatan aktif pada perangkat. Periksa rincian peringatan."))
    if stale:
        blocks.append(("stale", "Pembaruan jam tertunda. Angka terakhir belum menggambarkan kondisi saat ini."))
    if readings and watch_time:
        values = ", ".join(f"{label} {value} {unit}" for label, value, unit in readings)
        source = "Simulasi jam" if simulated else "Catatan jam"
        blocks.append(("simulated" if simulated else "watch", f"{source} pada {watch_time} mencatat {values}."))
    else:
        blocks.append(("watch", "Belum ada pembacaan jam dengan waktu yang terkonfirmasi."))
    labs = []
    flagged = False
    for row in reviewed_rows:
        if not row.get("label") or not row.get("value"):
            raise ValueError("Each reviewed row requires label and value.")
        flag = str(row.get("flag", "")).strip().lower()
        annotation = ""
        if flag in ("l", "low", "rendah", "h", "high", "tinggi"):
            flagged = True
            direction = "rendah" if flag in ("l", "low", "rendah") else "tinggi"
            annotation = f" (ditandai {direction} oleh lab)"
        unit = str(row.get("unit", "") or "").strip()
        labs.append(f"{row['label']} {row['value']}{(' ' + unit) if unit else ''}{annotation}")
    if labs:
        when = f"tanggal {lab_date}" if lab_date else "dengan tanggal belum terkonfirmasi"
        blocks.append(("flagged" if flagged else "lab", f"Hasil MCU {when} mencatat " + ", ".join(labs) + "."))
    else:
        blocks.append(("lab", "Belum ada hasil MCU yang dikonfirmasi."))
    return " ".join(sentence for kind, sentence in sorted(blocks, key=lambda b: -scores[b[0]]))


def daily_brief(*, wearer, reviewed_rows=(), structured=False, plan=None, **observations):
    """Render Markdown bullets, or return section fields for a structured client.

    When ``plan`` (from planner.plan_day) is supplied, the Kebiasaan and
    Pilihan makan sections come from the tag-filtered library instead of the
    legacy static strings below. The legacy strings remain as the fallback
    when no plan is given, so old callers keep working.
    """
    rows = list(reviewed_rows)
    overview = summarize(reviewed_rows=rows, **observations)
    sections = {f"Kabar {wearer} hari ini": overview}
    if observations.get("active_alert"):
        sections["Langkah sekarang"] = f"Segera cek keadaan {wearer} dan buka rincian peringatan."
        return sections if structured else _bullets(sections)
    if observations.get("simulated") or observations.get("stale") or not (
        observations.get("readings") and observations.get("watch_time")
    ):
        lifestyle = f"Tanyakan bagaimana perasaan {wearer} sebelum merencanakan aktivitas hari ini."
    else:
        lifestyle = (f"Ajak {wearer} mencatat kegiatan saat jam mengambil bacaan. "
                     "Catatan ini membantu keluarga membandingkan bacaan saat istirahat dan saat bergerak.")
    high_ldl = any(row["label"].strip().casefold() == "ldl cholesterol" and
               str(row.get("flag", "")).strip().lower() in ("h", "high", "tinggi") for row in rows)
    if high_ldl:
        lifestyle += " Saat kontrol berikutnya, bawa hasil MCU untuk membahas kolesterol LDL."
        meals = (f"Jika sesuai dengan anjuran makan {wearer}, coba pepes ikan atau tahu kukus "
                 "sebagai pengganti lauk daging berlemak. Batasi makanan tinggi lemak jenuh, "
                 "misalnya daging berlemak dan masakan bersantan kental.")
    else:
        meals = (f"Ikuti pola makan yang biasa dianjurkan untuk {wearer}. "
                 "Data yang tersedia belum menjadi dasar untuk menyarankan pantangan khusus.")
    if plan is not None:
        sections["Kebiasaan hari ini"] = plan.get("habits") or lifestyle
        sections["Pilihan makan"] = plan.get("meals") or meals
    else:
        lifestyle += (
            " Contoh umum, jika merasa sehat dan aktivitas ini sesuai anjuran tenaga kesehatan: "
            "jalan santai di permukaan rata atau gerakan ringan sambil duduk. "
            "Tunda olahraga jika sedang tidak enak badan atau ada peringatan yang belum diperiksa. "
            "Untuk aktivitas di luar, cek indeks UV setempat dan pilih tempat teduh saat UV tinggi."
        )
        meals += (
            " Contoh menu, sesuaikan dengan alergi dan aturan makan yang sudah diberikan. "
            "Sarapan: oatmeal tanpa gula dengan pepaya dan telur rebus. "
            "Makan siang: nasi merah, pepes ikan, dan sayur bening. "
            "Makan malam: sup sayur dengan tahu dan nasi. "
            "Batasi minuman manis dan makanan tinggi garam seperti mi instan."
        )
        sections["Kebiasaan hari ini"] = lifestyle
        sections["Pilihan makan"] = meals
    return sections if structured else _bullets(sections)


def _bullets(sections):
    return "\n".join(f"- **{heading}.** {body}" for heading, body in sections.items())
