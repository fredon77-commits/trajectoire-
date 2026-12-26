package fr.moncap.app;

import android.app.Activity;
import android.content.Intent;
import android.speech.RecognizerIntent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Locale;

/**
 * Dicter à Pépite. On ouvre la fenêtre d'écoute du téléphone (souvent celle de Google), et on reçoit le texte compris.
 * Mon Cap n'ouvre jamais le micro lui-même : aucune autorisation demandée, aucun son reçu.
 */
@CapacitorPlugin(name = "Dictee")
public class Dictee extends Plugin {

    private static Intent demande() {
        Locale ici = Locale.getDefault();
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, ici.getLanguage().equals("fr") ? ici.toLanguageTag() : "fr-FR")
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "Dis ta phrase. Tu pourras la relire avant de l’envoyer.");
    }

    @PluginMethod
    public void possible(PluginCall call) {
        call.resolve(new JSObject().put("oui", demande().resolveActivity(getContext().getPackageManager()) != null));
    }

    @PluginMethod
    public void ecouter(PluginCall call) {
        try { startActivityForResult(call, demande(), "entendu"); } catch (RuntimeException e) { call.resolve(new JSObject().put("texte", "")); } // retirée du téléphone entre-temps
    }

    @ActivityCallback
    private void entendu(PluginCall call, ActivityResult r) {
        if (call == null) return;
        ArrayList<String> l = r.getResultCode() == Activity.RESULT_OK && r.getData() != null ? r.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
        call.resolve(new JSObject().put("texte", l == null || l.isEmpty() || l.get(0) == null ? "" : l.get(0)));
    }
}
