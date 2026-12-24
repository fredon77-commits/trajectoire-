package fr.moncap.app;

import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.common.MlKit;
import com.google.mlkit.genai.common.DownloadCallback;
import com.google.mlkit.genai.common.FeatureStatus;
import com.google.mlkit.genai.prompt.GenerateContentRequest;
import com.google.mlkit.genai.prompt.GenerateContentResponse;
import com.google.mlkit.genai.prompt.Generation;
import com.google.mlkit.genai.prompt.TextPart;
import com.google.mlkit.genai.prompt.java.GenerativeModelFutures;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * L'IA du téléphone (Gemini Nano), quand il en a une. La question et la réponse restent sur le téléphone, mais ML Kit envoie à Google des mesures d'usage :
 * rien ne démarre donc sans { accord: true }, que l'appli n'envoie que si la personne l'a voulu (E.reglages.iaTelephone).
 */
@CapacitorPlugin(name = "CerveauLocal")
public class CerveauLocal extends Plugin {

    private final Handler fil = new Handler(Looper.getMainLooper());
    private GenerativeModelFutures modele;

    private GenerativeModelFutures modele() {
        if (modele == null) {
            try { MlKit.initialize(getContext()); } catch (IllegalStateException e) { /* déjà prêt */ }
            modele = GenerativeModelFutures.from(Generation.INSTANCE.getClient());
        }
        return modele;
    }

    private interface Suite<T> { void rendre(T valeur) throws Exception; }

    /** Attend une réponse, jamais plus longtemps que prévu. */
    private <T> void attendre(PluginCall call, long delai, java.util.function.Supplier<ListenableFuture<T>> travail, Suite<T> suite) {
        fil.post(() -> {
            try {
                ListenableFuture<T> f = travail.get(); boolean[] rendu = { false };
                Runnable tard = () -> { if (rendu[0]) return; rendu[0] = true; f.cancel(true); call.reject("trop long", "delai"); };
                fil.postDelayed(tard, delai);
                f.addListener(() -> { if (rendu[0]) return; rendu[0] = true; fil.removeCallbacks(tard); try { suite.rendre(f.get()); } catch (Exception e) { call.reject("indisponible", "absent"); } }, fil::post);
            } catch (RuntimeException | LinkageError e) { call.reject("indisponible", "absent"); }
        });
    }

    private static boolean accord(PluginCall call) { return Boolean.TRUE.equals(call.getBoolean("accord", false)); }

    /** { accord } -> { pret, etat } ; etat : « pret », « telechargeable », « en-cours », « absent », ou « accord » s'il manque. */
    @PluginMethod
    public void etat(PluginCall call) {
        if (!accord(call)) { call.resolve(new JSObject().put("pret", false).put("etat", "accord")); return; }
        attendre(call, 3000, () -> modele().checkStatus(), (Integer s) -> call.resolve(new JSObject().put("pret", s == FeatureStatus.AVAILABLE).put("etat", s == FeatureStatus.AVAILABLE ? "pret" : s == FeatureStatus.DOWNLOADABLE ? "telechargeable" : s == FeatureStatus.DOWNLOADING ? "en-cours" : "absent")));
    }

    @PluginMethod
    public void telecharger(PluginCall call) {
        if (!accord(call)) { call.reject("accord manquant", "accord"); return; }
        fil.post(() -> { try { modele().download(new DownloadCallback() { }); call.resolve(); } catch (RuntimeException | LinkageError e) { call.reject("indisponible", "absent"); } });
    }

    /** { accord, consigne, phrase, delai } -> { texte } : un objet JSON et rien d'autre. Ce qu'il contient reste à vérifier par l'appli (pepite/actions.js). */
    @PluginMethod
    public void demander(PluginCall call) {
        String consigne = call.getString("consigne", ""), phrase = call.getString("phrase", "");
        if (!accord(call)) { call.reject("accord manquant", "accord"); return; }
        if (phrase.isEmpty()) { call.reject("phrase vide", "forme"); return; }
        GenerateContentRequest.Builder b = new GenerateContentRequest.Builder(new TextPart(consigne + "\n" + phrase));
        b.setTemperature(0f); b.setTopK(1); b.setCandidateCount(1); b.setMaxOutputTokens(256);
        attendre(call, Math.max(1000, Math.min(15000, call.getInt("delai", 5000))), () -> modele().generateContent(b.build()), (GenerateContentResponse r) -> {
            String t = r.getCandidates().isEmpty() ? "" : r.getCandidates().get(0).getText(); int i = t.indexOf('{'), j = t.lastIndexOf('}');
            try { call.resolve(new JSObject().put("texte", new JSONObject(t.substring(Math.max(0, i), j + 1)).toString())); } catch (JSONException | RuntimeException e) { call.reject("réponse illisible", "forme"); }
        });
    }

    @Override protected void handleOnDestroy() { if (modele != null) modele.getGenerativeModel().close(); super.handleOnDestroy(); }
}
