# Feed the Azure VM from the Wokwi watch

The Azure VM in [`deploy-azure-vm.md`](deploy-azure-vm.md) generates its own
readings (`JAGSI_LOCAL_VITALS`). This runbook replaces that feed with the Wokwi
watch, so a presenter can move a Wokwi control, press SOS or simulate a fall and
the hosted dashboard shows it. The data stay fictional: the Wokwi firmware marks
every reading `sim: true`.

There are two routes. Use route A for the presentation; keep route B as the
fallback.

```
A (recommended)  Wokwi --MQTT/TLS, X.509--> Azure IoT Hub --Event Grid--> https://<vm>/api/ingest/eventgrid
                 https://<vm> backend --direct method (ack_alert, set_motion, ...)--> IoT Hub --> Wokwi

B (fallback)     Wokwi --MQTT 1883--> broker.hivemq.com <--subscribe-- VM backend
```

| | A. Azure IoT Hub | B. Public broker |
|---|---|---|
| Device identity | X.509 certificate, only this watch can send | anyone can publish on the prefix |
| Wokwi project | needs `azure_config.h`, which holds the device private key | the team's public project, unchanged |
| Running cost | F1 hub: about 38 minutes of Wokwi a day with the motion stream on, about 4.4 hours with it off | none |
| Backend change | `JAGSI_INGEST=azure` + Event Grid pointed at the VM | `JAGSI_TOPIC_BASE` only |

Because the VM already serves the backend over HTTPS at `/api/`, Event Grid can
deliver straight to it. The temporary Cloudflare tunnel used for the
[28 November IoT Hub check](evidence/azure-iot-hub-2026-11-28.md) is no longer
needed.

## Before you start

- The VM from [`deploy-azure-vm.md`](deploy-azure-vm.md) runs `development` and
  answers at `https://<host>/api/health`. Update it to a commit that contains this
  runbook (see "Update to a newer commit" there). The examples use
  `jagsi-demo-90ab.japaneast.cloudapp.azure.com`.
- For route A, the IoT hub from [`azure-setup.md`](azure-setup.md) exists
  (`infra/azure/deploy.sh hub`, region `japaneast`). The machine that ran that
  command holds `infra/azure/out/` and `firmware/jagsi-watch/azure_config.h`.
  Either the same person does steps A1, A3 and A4, or shares those files privately.
  They never go into git, chat groups or a public Wokwi project.
- SSH access to the VM (the `ssh-my-ip` rule must contain your IP).

Two backend variables are added by this change:

| Variable | Meaning |
|---|---|
| `JAGSI_HOSTED_WOKWI=1` | The watch for this deployment is the Wokwi simulation. Turns on Google pairing (`/api/hosted-demo-pair`) with the code the watch shows, which used to require `JAGSI_LOCAL_VITALS`. The backend refuses to start if both are set. |
| `watch_source` in `/api/health` | `local` (backend-generated readings), `wokwi`, or `device`. Use it to check which feed is live. |

Examples of the full environment files are in
[`infra/azure/vm/`](../infra/azure/vm/).

## Route A: Wokwi through Azure IoT Hub

### A1. Copy the IoT Hub settings to the VM

On the machine that ran `deploy.sh hub` (Git Bash or WSL on Windows):

```bash
scp -i ~/.ssh/jagsi_azure infra/azure/out/backend.env \
    azureuser@jagsi-demo-90ab.japaneast.cloudapp.azure.com:/tmp/jagsi-iothub.env
```

### A2. Switch the backend to IoT Hub

On the VM:

```bash
# Keep the simulated configuration so you can switch back in one command.
sudo cp /etc/jagsi/backend.env /etc/jagsi/backend.env.simulated

# Remove the simulated feed and give the Wokwi readings their own database, so
# the trend window never mixes simulated and Wokwi rows.
sudo sed -i '/^JAGSI_LOCAL_VITALS/d; /^JAGSI_DB_PATH=/d' /etc/jagsi/backend.env
grep -E '^JAGSI_(INGEST|IOTHUB_HOSTNAME|IOTHUB_POLICY|IOTHUB_POLICY_KEY|EVENTGRID_KEY)=' \
     /tmp/jagsi-iothub.env | sudo tee -a /etc/jagsi/backend.env >/dev/null
printf 'JAGSI_HOSTED_WOKWI=1\nJAGSI_DB_PATH=/var/lib/jagsi/jagsi-wokwi.db\n' \
     | sudo tee -a /etc/jagsi/backend.env >/dev/null
shred -u /tmp/jagsi-iothub.env

sudo systemctl restart jagsi-backend
curl -s 127.0.0.1:8000/api/health | python3 -m json.tool
```

Expect `"ingest": "azure"` and `"watch_source": "wokwi"`. If the service does not
start, `sudo journalctl -u jagsi-backend -n 30` names the missing variable.

The new database starts empty, so presenters pair again on `/setup` (see
"Pair an account with the watch" below). Hosted MCU and pairing variables already
in the file are kept.

### A3. Point Event Grid at the VM

Back on the machine with the Azure CLI:

```bash
infra/azure/deploy.sh eventgrid https://jagsi-demo-90ab.japaneast.cloudapp.azure.com
```

The script first posts an empty batch to
`https://<host>/api/ingest/eventgrid?key=...` and stops unless the VM answers 200.
A 404 means step A2 did not take effect; a 401 means the VM's
`JAGSI_EVENTGRID_KEY` differs from `infra/azure/out/eventgrid.key`.

The subscription keeps its name, `jagsi-backend`, so this replaces the old tunnel
URL. If Azure reports that the subscription already exists, delete it and run the
command again:

```bash
az eventgrid event-subscription delete --name jagsi-backend \
  --source-resource-id "$(az iot hub show -n <hub-name> --query id -o tsv)"
```

### A4. Make an Azure copy of the Wokwi project

Do not add the key to the team's public project
([JagSi Watch v0.2.0](https://wokwi.com/projects/481394034315887617)). Create a
separate project instead:

1. Open [a new ESP32 project](https://wokwi.com/projects/new/esp32) and sign in.
2. From `firmware/jagsi-watch/` on `development`, copy `sketch.ino` and
   `diagram.json` over the defaults, and add `motion_window.h`, `azure_roots.h`
   and `azure_method.h` as new files with exactly those names.
3. Add the libraries from `libraries.txt` in the Library Manager.
4. Add a file named `azure_config.h` and paste the contents generated by
   `deploy.sh hub`.
5. If your Wokwi plan can make projects private, do so before saving. Otherwise
   do not save the project after step 4, and paste `azure_config.h` again each
   session. If the key was ever saved in a public project, retire it after the
   presentation: delete `infra/azure/out/jagsi-watch-01.key.pem` and re-run
   `deploy.sh hub`. That registers a new certificate and writes a new
   `azure_config.h`; the backend settings and the Event Grid subscription stay
   valid.

Press Play. The Serial Monitor should show, in order:

```
Transport: Azure IoT Hub (TLS + X.509)
[WIFI] connected, IP ...
[MQTT] waiting for NTP time before TLS...      (a few seconds)
[MQTT] connected
```

The TLS handshake is slow on the free Wokwi tier. Keep the Wokwi tab in front and
watch the speed gauge, as for the public-broker build.

### A5. Check the whole path

```bash
H=https://jagsi-demo-90ab.japaneast.cloudapp.azure.com
infra/azure/deploy.sh status                                       # device connectionState: Connected
curl -s $H/api/devices/jagsi-watch-01/telemetry/latest             # run twice: received_at advances, "simulated": true
curl -s $H/api/health | python3 -m json.tool                       # bridge.last_message_at keeps moving
```

Then, in the browser on `https://<host>/beranda`:

1. Turn the heart-rate potentiometer in Wokwi. The card follows within a few
   seconds.
2. Type `scenario rising_hr` in the Wokwi Serial Monitor and watch the value climb.
3. Press the SOS button. The alert appears on the dashboard. Acknowledge it: the
   Wokwi Serial Monitor prints `[CMD] direct method ack_alert -> 200` and the LED
   stops.
4. Stop the simulation. The dashboard turns stale, and the device shows offline
   once IoT Hub reports the disconnect.

Record the commit, times and screenshots in
[`evidence/`](evidence/), following
[`azure-iot-hub-2026-11-28.md`](evidence/azure-iot-hub-2026-11-28.md).

### Save the F1 quota

Run Wokwi only while rehearsing or presenting. Between segments, switch the
motion stream off; turn it back on before demonstrating a fall:

```bash
curl -X POST $H/api/devices/jagsi-watch-01/command \
     -H 'Content-Type: application/json' -d '{"cmd":"set_motion","enabled":false}'
```

Check usage with `az iot hub show-quota-metrics -n <hub-name>`. The counter lags by
a few minutes. When the quota runs out, readings stop until the next UTC day; use
route B for the rest of that day.

## Route B: Wokwi through the public broker

Use this if the IoT Hub quota is gone or the TLS connection will not come up from
Wokwi. The team's public Wokwi project works unchanged.

On the VM:

```bash
sudo cp /etc/jagsi/backend.env /etc/jagsi/backend.env.simulated   # if not done yet
sudo sed -i '/^JAGSI_LOCAL_VITALS/d; /^JAGSI_DB_PATH=/d; /^JAGSI_INGEST=/d' /etc/jagsi/backend.env
printf '%s\n' 'JAGSI_TOPIC_BASE=jagsi/abal/demo-wflx1f/v1/' 'JAGSI_RESTRICT_DEVICE=1' \
       'JAGSI_HOSTED_WOKWI=1' 'JAGSI_DB_PATH=/var/lib/jagsi/jagsi-wokwi.db' \
       | sudo tee -a /etc/jagsi/backend.env >/dev/null
sudo systemctl restart jagsi-backend
curl -s 127.0.0.1:8000/api/health | python3 -m json.tool          # "ingest": "mqtt", "watch_source": "wokwi"
```

`JAGSI_TOPIC_BASE` must match the firmware's `TOPIC_BASE`, trailing slash
included. `JAGSI_RESTRICT_DEVICE=1` drops messages for any device other than
`jagsi-watch-01`, but anyone can still publish as that device on a public broker.
The IoT Hub variables can stay in the file; they are ignored while `JAGSI_INGEST`
is unset.

Run only one Wokwi watch at a time. Two running copies publish as the same device
and their readings interleave.

## Pair an account with the watch

Like a real smartband, the watch shows its own pairing code. Once Wokwi prints
`[MQTT] connected` it also prints, in the Serial Monitor:

```
[PAIR] Kode pemasangan: K7Q2MX (berlaku 10 menit). Masukkan di halaman Pasangkan smartband; ketik "pair" untuk kode baru.
```

On `/setup`, after Google sign-in and the wearer profile, type those six
characters on **Pasangkan smartband**. Several Google accounts may use the same
code while it is valid. After 10 minutes the watch prints a new code on its own;
type `pair` in the Serial Monitor to get one sooner. The code travels in the
status message, so it works on both routes; on route B anyone on the public
broker could publish one, which is no weaker than the shared code it replaces.

`JAGSI_HOSTED_PAIRING_SHA256` is optional now. If it is set, its shared code is
still accepted as a fallback for rehearsals without a running watch.

## Switch back to the simulated feed

```bash
sudo cp /etc/jagsi/backend.env.simulated /etc/jagsi/backend.env
sudo systemctl restart jagsi-backend
```

The Event Grid subscription can stay; the backend answers it with 404 while not in
Azure mode, and Event Grid gives up after three attempts per message.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `jagsi-backend` will not start: "both are set" | `JAGSI_LOCAL_VITALS` is still in `/etc/jagsi/backend.env` |
| `deploy.sh eventgrid` says HTTP 404 | the VM is not in Azure mode, or Nginx does not forward `/api/` |
| `deploy.sh eventgrid` says HTTP 401 | `JAGSI_EVENTGRID_KEY` on the VM differs from `infra/azure/out/eventgrid.key` |
| Wokwi stays at `waiting for NTP time` | Wokwi has no internet; restart the simulation |
| Wokwi `[MQTT] failed, state=-2` | TLS failed: wrong host in `azure_config.h`, or the simulation is too slow to finish the handshake |
| Wokwi `[MQTT] failed, state=5` | the certificate in `azure_config.h` is not the registered one; paste the current file |
| Device Connected but dashboard does not change | Event Grid subscription still points at the old tunnel; repeat A3 |
| Readings stop after about 40 minutes | F1 daily quota; see "Save the F1 quota" |
| `/setup` pairing answers 404 | `JAGSI_HOSTED_WOKWI=1` is missing, or the Supabase pairing variables were removed |
| `/setup` says the code does not match, IoT Hub shows the device Disconnected | Wokwi printed `Transport: public broker`: `azure_config.h` is missing from the Wokwi project or misnamed, so the code went to the public broker. Add the file and run again |
| Wokwi build fails with `azure_method.h` (or `azure_roots.h`): No such file | the tab is empty or its name has a stray character; delete it, create it again and paste the file |
| `/setup` says the code does not match | the code is older than 10 minutes, or Wokwi was restarted and printed a new one; type `pair` and use the newest `[PAIR]` line |
