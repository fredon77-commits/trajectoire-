package fr.moncap.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.annotation.NonNull;
import androidx.annotation.RequiresApi;
import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.core.graphics.drawable.IconCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import org.json.JSONException;

/**
 * L'oreille de Pépite. Trois façons d'écouter, choisies par app/js/services/oreille.js : « local » (reconnaissance d'Android qui reste sur le téléphone),
 * « service » (reconnaissance habituelle, qui peut passer par Internet) et « vosk ». Rien n'est enregistré, rien n'est envoyé à Mon Cap.
 * Tout ce qui touche à la reconnaissance se passe sur le fil principal, comme Android le demande.
 */
@CapacitorPlugin(name = "Oreille", permissions = @Permission(alias = "micro", strings = { Manifest.permission.RECORD_AUDIO }))
public class Oreille extends Plugin {

    static final String PARLER = "fr.moncap.app.PARLER";
    private static final int ESSAIS = 3, FIN_MAX = 1200;

    private final Handler fil = new Handler(Looper.getMainLooper());
    private Vosk vosk;
    private String francais = "inconnu";
    private boolean surTelephone, veille;
    private Ecoute ecoute;

    /** Une écoute, du toucher au silence. */
    private final class Ecoute {
        int n, rates; String mode; boolean continu, arret, prete; List<String> mots = Collections.emptyList();
        PluginCall debut, fin; SpeechRecognizer moteur;
    }

    @Override
    public void load() {
        vosk = new Vosk(getContext());
        raccourci();
        parRaccourci(getActivity().getIntent());
    }

    /* --- ce que ce téléphone sait faire --- */
    @PluginMethod
    public void etat(PluginCall call) {
        fil.post(() -> {
            Context c = getContext();
            surTelephone = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(c);
            if (!surTelephone) francais = "absent";
            if (surTelephone && Build.VERSION.SDK_INT >= 33 && !francais.equals("pret")) chercherFrancais(() -> repondre(call)); else repondre(call);
        });
    }

    private void repondre(PluginCall call) {
        call.resolve(new JSObject().put("local", surTelephone && (francais.equals("pret") || francais.equals("inconnu"))).put("francais", francais)
            .put("service", SpeechRecognizer.isRecognitionAvailable(getContext())).put("vosk", vosk.present()).put("veille", vosk.present()).put("permis", permis()));
    }

    @RequiresApi(33)
    private void chercherFrancais(Runnable suite) {
        SpeechRecognizer r = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
        boolean[] rendu = { false };
        Runnable fini = () -> { if (rendu[0]) return; rendu[0] = true; r.destroy(); suite.run(); };
        fil.postDelayed(fini, 2500); // certains téléphones ne répondent jamais
        try {
            r.checkRecognitionSupport(demande(true, Collections.emptyList()), fil::post, new RecognitionSupportCallback() {
                @Override public void onSupportResult(@NonNull RecognitionSupport s) {
                    if (!rendu[0]) francais = enFrancais(s.getInstalledOnDeviceLanguages()) ? "pret" : enFrancais(s.getPendingOnDeviceLanguages()) ? "en-cours" : enFrancais(s.getSupportedOnDeviceLanguages()) ? "telechargeable" : "absent";
                    fini.run();
                }
                @Override public void onError(int code) { fini.run(); }
            });
        } catch (RuntimeException e) { fini.run(); }
    }

    private static boolean enFrancais(List<String> langues) {
        for (String l : langues) if (l.toLowerCase(Locale.ROOT).startsWith("fr")) return true;
        return false;
    }

    /** Demande à Android de faire venir le français sur le téléphone. */
    @PluginMethod
    public void telecharger(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33) { call.resolve(new JSObject().put("ok", false)); return; }
        fil.post(() -> {
            try {
                SpeechRecognizer r = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
                r.triggerModelDownload(demande(true, Collections.emptyList()));
                fil.postDelayed(r::destroy, 15000);
                call.resolve(new JSObject().put("ok", true));
            } catch (RuntimeException e) { call.resolve(new JSObject().put("ok", false)); }
        });
    }

    /* --- l'autorisation du micro --- */
    private String permis() {
        PermissionState p = getPermissionState("micro");
        return p == PermissionState.GRANTED ? "oui" : p == PermissionState.DENIED ? "bloque" : p == PermissionState.PROMPT_WITH_RATIONALE ? "refuse" : "ademander";
    }

    @PluginMethod
    public void autoriser(PluginCall call) {
        if (permis().equals("oui")) rendrePermis(call); else requestPermissionForAlias("micro", call, "rendrePermis");
    }

    @PermissionCallback
    private void rendrePermis(PluginCall call) { call.resolve(new JSObject().put("permis", permis())); }

    @PluginMethod
    public void reglages(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
        call.resolve();
    }

    /* --- écouter --- */
    @PluginMethod
    public void ecouter(PluginCall call) {
        if (!permis().equals("oui")) { call.reject("micro fermé", "refus"); return; }
        Ecoute e = new Ecoute();
        e.n = call.getInt("n", 0); e.mode = call.getString("mode", "service"); e.continu = Boolean.TRUE.equals(call.getBoolean("continu", true)); e.debut = call;
        try { e.mots = call.getArray("mots", new JSArray()).toList(); } catch (JSONException x) { /* sans indices, on écoute quand même */ }
        fil.post(() -> {
            couper(null);
            if (enAppel()) { call.reject("appel en cours", "occupe"); return; }
            ecoute = e; veille = false; surveiller();
            vosk.arreter(false, () -> { // le micro de la veille doit être rendu avant d'en ouvrir un autre
                if (ecoute != e) return;
                if (e.mode.equals("vosk")) parVosk(e); else ouvrir(e);
            });
        });
    }

    private void parVosk(Ecoute e) {
        vosk.demarrer(new JSArray(e.mots).toString(), false, new Vosk.Sortie() {
            @Override public void pret() { if (ecoute == e) prete(e); }
            @Override public void partiel(String t) { if (ecoute == e) dire("partiel", e, "texte", t); }
            @Override public void phrase(String t) { if (ecoute == e) { dire("phrase", e, "texte", t); if (!e.continu) couper("phrase"); } }
            @Override public void niveau(float v) { if (ecoute == e) dire("niveau", e, "v", v); }
            @Override public void appel() { }
            @Override public void erreur(String code) { if (ecoute == e) rater(e, code); }
        });
    }

    private Intent demande(boolean local, List<String> mots) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fr-FR").putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName())
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1200).putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1500);
        if (local) i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        if (Build.VERSION.SDK_INT >= 33 && !mots.isEmpty()) i.putStringArrayListExtra(RecognizerIntent.EXTRA_BIASING_STRINGS, new ArrayList<>(mots));
        return i;
    }

    private void ouvrir(Ecoute e) {
        boolean local = e.mode.equals("local") && Build.VERSION.SDK_INT >= 31;
        try {
            if (e.moteur == null) {
                e.moteur = local ? SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext()) : SpeechRecognizer.createSpeechRecognizer(getContext());
                e.moteur.setRecognitionListener(new Suite(e));
            }
            e.moteur.startListening(demande(local, e.mots));
        } catch (RuntimeException x) { rater(e, "absent"); }
    }

    /** Android s'arrête après chaque phrase : on rouvre aussitôt, jusqu'à ce que l'appli dise stop. */
    private void reprendre(Ecoute e, int delai, boolean neuf) {
        if (neuf && e.moteur != null) { e.moteur.destroy(); e.moteur = null; }
        fil.postDelayed(() -> { if (ecoute == e && !e.arret) ouvrir(e); }, delai);
    }

    private final class Suite implements RecognitionListener {
        private final Ecoute e;
        Suite(Ecoute e) { this.e = e; }

        private String texte(Bundle b) {
            ArrayList<String> l = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            return l == null || l.isEmpty() || l.get(0) == null ? "" : l.get(0).trim();
        }

        @Override public void onReadyForSpeech(Bundle b) { if (ecoute == e) prete(e); }
        @Override public void onBeginningOfSpeech() { e.rates = 0; }
        @Override public void onRmsChanged(float db) { if (ecoute == e) dire("niveau", e, "v", Math.max(0f, Math.min(1f, (db + 2f) / 12f))); }
        @Override public void onBufferReceived(byte[] son) { } // le son lui-même n'est jamais gardé
        @Override public void onEndOfSpeech() { }
        @Override public void onEvent(int type, Bundle b) { }
        @Override public void onPartialResults(Bundle b) { String t = texte(b); if (ecoute == e && !t.isEmpty()) dire("partiel", e, "texte", t); }

        @Override public void onResults(Bundle b) {
            if (ecoute != e) return;
            String t = texte(b); e.rates = 0;
            if (!t.isEmpty()) dire("phrase", e, "texte", t);
            if (e.arret) couper(null); else if (e.continu) reprendre(e, 20, false); else couper("phrase");
        }

        @Override public void onError(int code) {
            if (ecoute != e) return;
            if (e.arret) { couper(null); return; }
            switch (code) {
                case SpeechRecognizer.ERROR_NO_MATCH: case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                    if (e.continu) reprendre(e, 50, false); else couper("silence"); break;
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: rater(e, "refus"); break;
                case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED: case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE: if (e.mode.equals("local")) { francais = "absent"; rater(e, "langue"); } else rater(e, "absent"); break;
                case SpeechRecognizer.ERROR_NETWORK: case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: rater(e, "reseau"); break;
                default: // moteur occupé, coupé ou en panne : quelques essais, puis on le dit
                    if (++e.rates <= ESSAIS) reprendre(e, 250 * e.rates, true);
                    else rater(e, code == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || code == SpeechRecognizer.ERROR_AUDIO || code == SpeechRecognizer.ERROR_TOO_MANY_REQUESTS ? "occupe" : "panne");
            }
        }
    }

    private void prete(Ecoute e) { e.prete = true; if (e.debut != null) { e.debut.resolve(); e.debut = null; } }

    private void dire(String nom, Ecoute e, String cle, Object valeur) { notifyListeners(nom, new JSObject().put("n", e.n).put(cle, valeur)); }

    private void rater(Ecoute e, String code) {
        PluginCall debut = e.debut; e.debut = null;
        couper(null);
        if (debut != null) debut.reject("écoute impossible", code); else dire("erreur", e, "code", code);
    }

    /** Ferme l'écoute en cours. Une raison : l'appli est prévenue, car ce n'est pas elle qui l'a demandé. */
    private void couper(String raison) {
        Ecoute e = ecoute; if (e == null) return;
        ecoute = null;
        if (e.moteur != null) { try { e.moteur.cancel(); e.moteur.destroy(); } catch (RuntimeException x) { /* déjà parti */ } e.moteur = null; }
        if (e.mode.equals("vosk")) vosk.arreter(false, null);
        if (e.debut != null) { e.debut.reject("écoute remplacée", "ferme"); e.debut = null; }
        if (e.fin != null) { e.fin.resolve(); e.fin = null; }
        if (raison != null) dire("fini", e, "raison", raison);
    }

    @PluginMethod
    public void arreter(PluginCall call) {
        boolean jeter = Boolean.TRUE.equals(call.getBoolean("jeter", false));
        fil.post(() -> {
            Ecoute e = ecoute;
            if (e == null || jeter || !e.prete) { couper(null); call.resolve(); return; }
            e.arret = true; if (e.fin != null) e.fin.resolve(); e.fin = call;
            if (e.mode.equals("vosk")) { vosk.arreter(true, () -> { if (ecoute == e) couper(null); }); return; }
            try { e.moteur.stopListening(); } catch (RuntimeException x) { couper(null); return; }
            fil.postDelayed(() -> { if (ecoute == e) couper(null); }, FIN_MAX);
        });
    }

    /* --- « Hey Pépite » : jamais en dehors de l'écran, jamais en même temps qu'une écoute --- */
    @PluginMethod
    public void veiller(PluginCall call) {
        if (!vosk.present() || !permis().equals("oui")) { call.reject("indisponible", "absent"); return; }
        fil.post(() -> {
            if (ecoute != null || enAppel()) { call.reject("micro pris", "occupe"); return; }
            if (veille) { call.resolve(); return; }
            veille = true; surveiller();
            vosk.demarrer(Reveil.GRAMMAIRE, true, new Vosk.Sortie() {
                @Override public void pret() { call.resolve(); }
                @Override public void partiel(String t) { }
                @Override public void phrase(String t) { }
                @Override public void niveau(float v) { }
                @Override public void appel() { if (!veille) return; veille = false; vosk.arreter(false, () -> notifyListeners("appel", new JSObject())); }
                @Override public void erreur(String code) { veille = false; call.reject("veille impossible", code); notifyListeners("veilleFinie", new JSObject()); }
            });
        });
    }

    @PluginMethod
    public void finVeille(PluginCall call) {
        fil.post(() -> { if (!veille) { call.resolve(); return; } veille = false; vosk.arreter(false, call::resolve); });
    }

    /* --- appel téléphonique, appli quittée : tout s'arrête --- */
    private boolean enAppel() {
        int m = ((AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE)).getMode();
        return m == AudioManager.MODE_RINGTONE || m == AudioManager.MODE_IN_CALL || m == AudioManager.MODE_IN_COMMUNICATION;
    }

    private final Runnable garde = new Runnable() {
        @Override public void run() { if (ecoute == null && !veille) return; if (enAppel()) toutFermer(); else fil.postDelayed(this, 500); }
    };

    private void surveiller() { fil.removeCallbacks(garde); fil.postDelayed(garde, 500); }

    private void toutFermer() {
        couper("pause");
        if (veille) { veille = false; vosk.arreter(false, null); notifyListeners("veilleFinie", new JSObject()); }
    }

    @Override protected void handleOnPause() { super.handleOnPause(); toutFermer(); }
    @Override protected void handleOnDestroy() { toutFermer(); vosk.fermer(); super.handleOnDestroy(); }

    /* --- « Parler à Pépite », en appuyant longtemps sur l'icône --- */
    private void raccourci() {
        try {
            Context c = getContext();
            ShortcutManagerCompat.setDynamicShortcuts(c, Collections.singletonList(new ShortcutInfoCompat.Builder(c, "parler").setShortLabel(c.getString(R.string.parler))
                .setIcon(IconCompat.createWithResource(c, R.drawable.raccourci_parler)).setIntent(new Intent(PARLER).setClass(c, MainActivity.class)).build()));
        } catch (RuntimeException e) { /* certains lanceurs n'en veulent pas : l'appli s'en passe */ }
    }

    private void parRaccourci(Intent i) {
        if (i == null || !PARLER.equals(i.getAction())) return;
        i.setAction(Intent.ACTION_MAIN); // une seule fois : rouvrir l'appli depuis les applis récentes ne doit pas ouvrir le micro
        if ((i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) notifyListeners("raccourci", new JSObject(), true);
    }

    @Override protected void handleOnNewIntent(Intent i) { super.handleOnNewIntent(i); parRaccourci(i); }
}
