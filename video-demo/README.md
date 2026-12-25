# Daniel & Grace — démonstration vidéo

La vidéo est rendue à 1080 × 1920, 30 images/s et 750 images (25 secondes), sans bande sonore. Les captures proviennent de la véritable application du dépôt, lancée localement avec une base éphémère en mémoire. Les noms utilisés sont ceux fournis pour la démonstration. Aucune donnée de production n'est utilisée ou modifiée ; aucune commande n'est passée et aucun message n'est publié.

## Régénérer

Prérequis : Node.js, les dépendances du projet parent, Microsoft Edge et FFmpeg. Depuis ce dossier :

```powershell
npm install
npm run capture
npm run render
ffmpeg -y -i out/Daniel_Grace_Demo_25s.mp4 -map 0:v:0 -c:v copy -an -movflags +faststart out/temp.mp4
Move-Item -LiteralPath out/temp.mp4 -Destination out/Daniel_Grace_Demo_25s.mp4 -Force
ffprobe -v error -show_entries format=duration -show_entries stream=codec_name,width,height,avg_frame_rate,nb_frames -of default=noprint_wrappers=1 out/Daniel_Grace_Demo_25s.mp4
```

`capture.cjs` démarre temporairement le serveur local, crée une invitation dans une base en mémoire, utilise Playwright pour capturer les écrans et s'arrête ensuite. Il remplit le message sans l'envoyer. Les captures originales sont dans `public/captures/`, et la composition Remotion dans `src/`. La variable `EDGE_PATH` permet de choisir un autre exécutable Edge pour la capture. Le script de rendu utilise l'emplacement Edge standard sous Windows ; adaptez-le si nécessaire.
