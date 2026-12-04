# Deploy the Zero fork

## Build and run

1. Build the image from this repository.

   ```sh
   docker build -f .docker/Dockerfile.multiarch -t flame-zero:local .
   ```

2. Create a persistent data directory. When replacing a Flame deployment, stop
   the old container and back up its data directory. Use that directory for
   the bind mount.

   ```sh
   install -d -m 700 data
   ```

3. Export your Flame login password as `PASSWORD`. Start the container.

   ```sh
   docker run -d --name flame -p 5005:5005 -e PASSWORD \
     --mount type=bind,source="$PWD/data",target=/app/data flame-zero:local
   ```

## Configure Uptime Kuma

Open Flame on port 5005 and sign in. Go to **Settings → Integrations**. Enter
the Kuma address and an API key, use **Test connection**, then assign any
existing monitors in **Application bindings**. Save the settings to show the
status dots. Flame saves the key in a server-side file inside the data directory.

For an existing deployment, keep `.kuma-settings.json` in the data directory
to preserve saved settings and bindings. To carry over defaults defined outside
the app, place the old monitor mapping in `.kuma-monitors.json` in that
directory. Each entry contains the app URL, monitor name, and monitor URL.

```json
[
  {
    "cardUrl": "https://photos.example.net",
    "name": "Photo Library",
    "monitorUrl": "http://photos:8080/health"
  }
]
```

For the initial connection, set `FLAME_KUMA_URL` to the Kuma server origin.
Set `FLAME_KUMA_API_KEY_FILE` to the path of the mounted key file inside the
container. Once you save in **Integrations**, Flame uses the saved connection.
