package fr.moncap.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.res.AssetManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayDeque;
import org.json.JSONException;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;

/** Vosk, entièrement sur le téléphone : « Hey Pépite », et la dictée de secours avec les mots de l'appli. Le son passe du micro au moteur sans jamais être gardé. */
final class Vosk {
    interface Sortie { void pret(); void partiel(String t); void phrase(String t); void niveau(float v); void appel(); void erreur(String code); }

    private static final String MODELE = "modele-fr", VERSION = "0.22";
    private static final int HZ = 16000, BLOC = HZ / 10, CALME = 15, RETOUR = 5; // blocs d'un dixième de seconde
    private static final double SILENCE = 60; // en dessous, une pièce vraiment calme : on laisse le moteur se reposer

    private final Context c;
    private final Handler fil = new Handler(Looper.getMainLooper());
    private Model modele;
    private volatile Tour tour;

    Vosk(Context c) { this.c = c.getApplicationContext(); }

    boolean present() {
        try { String[] l = c.getAssets().list(MODELE); return l != null && l.length > 0; } catch (IOException e) { return false; }
    }

    void demarrer(String grammaire, boolean reveil, Sortie s) {
        arreter(false, null);
        Tour t = new Tour(grammaire, reveil, s); tour = t; t.start();
    }

    /** Rend le micro, puis appelle « apres » sur le fil principal. */
    void arreter(boolean derniers, Runnable apres) {
        Tour t = tour; tour = null;
        if (t == null) { if (apres != null) apres.run(); return; }
        t.derniers = derniers; t.apres = apres; t.actif = false;
    }

    void fermer() {
        Tour t = tour; arreter(false, null);
        new Thread(() -> { try { if (t != null) t.join(3000); } catch (InterruptedException e) { return; } synchronized (this) { if (modele != null) { modele.close(); modele = null; } } }).start();
    }

    private synchronized Model charger() throws IOException {
        if (modele == null) modele = new Model(deplier().getPath());
        return modele;
    }

    /** Vosk lit des fichiers : au premier usage, le modèle sort du paquet de l'appli (68 Mo), dans son dossier privé. */
    private File deplier() throws IOException {
        File d = new File(c.getNoBackupFilesDir(), MODELE), fait = new File(d, "complet-" + VERSION);
        if (fait.exists()) return d;
        vider(d); copier(c.getAssets(), MODELE, d);
        if (!fait.createNewFile()) throw new IOException("modèle");
        return d;
    }

    private static void copier(AssetManager a, String de, File vers) throws IOException {
        String[] l = a.list(de);
        if (l != null && l.length > 0) { if (!vers.isDirectory() && !vers.mkdirs()) throw new IOException("dossier"); for (String x : l) copier(a, de + "/" + x, new File(vers, x)); return; }
        try (InputStream i = a.open(de); OutputStream o = new FileOutputStream(vers)) { byte[] b = new byte[65536]; for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n); }
    }

    private static void vider(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) vider(x); f.delete(); }

    private final class Tour extends Thread {
        private final String grammaire; private final boolean reveil; private final Sortie s;
        volatile boolean actif = true, derniers; volatile Runnable apres;

        Tour(String grammaire, boolean reveil, Sortie s) { super("pepite-oreille"); this.grammaire = grammaire; this.reveil = reveil; this.s = s; }

        private void sur(Runnable r) { fil.post(r); }

        @Override public void run() {
            Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO);
            String souci = null;
            try { ecouter(); } catch (IOException | RuntimeException | UnsatisfiedLinkError e) { souci = "panne"; } catch (Occupe e) { souci = "occupe"; }
            String code = souci;
            sur(() -> { if (tour == this) tour = null; Runnable a = apres; apres = null; if (code != null && actif) s.erreur(code); if (a != null) a.run(); });
        }

        private String texte(String json, String cle) {
            try { return new JSONObject(json).optString(cle).replace("[unk]", " ").replaceAll("\\s+", " ").trim(); } catch (JSONException e) { return ""; }
        }

        @SuppressLint("MissingPermission") // vérifiée par Oreille avant chaque départ
        private void ecouter() throws IOException, Occupe {
            Model m = charger(); if (!actif) return;
            AudioRecord micro = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, HZ, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(BLOC * 8, 2 * AudioRecord.getMinBufferSize(HZ, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)));
            try (Recognizer r = new Recognizer(m, HZ, grammaire)) {
                if (micro.getState() != AudioRecord.STATE_INITIALIZED) throw new Occupe();
                r.setWords(reveil); Reveil appel = new Reveil(); ArrayDeque<short[]> recents = new ArrayDeque<>(); int calmes = 0; String avant = "";
                micro.startRecording(); if (micro.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) throw new Occupe();
                sur(s::pret);
                while (actif) {
                    short[] b = new short[BLOC]; int n = micro.read(b, 0, BLOC); if (n < 0) throw new Occupe(); if (n == 0) continue;
                    double somme = 0; for (int i = 0; i < n; i++) somme += (double) b[i] * b[i]; double force = Math.sqrt(somme / n);
                    if (reveil) { // pièce silencieuse : rien à décoder, on garde juste la dernière demi-seconde pour ne pas couper le début d'un mot
                        calmes = force < SILENCE ? calmes + 1 : 0;
                        if (calmes > CALME) { recents.add(b); if (recents.size() > RETOUR) recents.poll(); continue; }
                        while (!recents.isEmpty()) { short[] x = recents.poll(); if (r.acceptWaveForm(x, x.length)) r.getResult(); }
                    } else { float v = (float) Math.min(1, force / 4000); sur(() -> s.niveau(v)); }
                    if (r.acceptWaveForm(b, n)) {
                        String j = r.getResult(); avant = "";
                        if (reveil) { if (appel.appelle(j)) { sur(() -> { if (tour == this) s.appel(); }); return; } }
                        else { String t = texte(j, "text"); if (!t.isEmpty()) sur(() -> s.phrase(t)); }
                    } else if (!reveil) { String t = texte(r.getPartialResult(), "partial"); if (!t.isEmpty() && !t.equals(avant)) { avant = t; sur(() -> s.partiel(t)); } }
                }
                if (derniers && !reveil) { String t = texte(r.getFinalResult(), "text"); if (!t.isEmpty()) sur(() -> s.phrase(t)); }
            } finally { micro.release(); }
        }
    }

    private static final class Occupe extends Exception { }
}
