package fr.moncap.app;

import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import androidx.core.content.IntentCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * Ce que la personne envoie elle-même à Mon Cap : un texte copié (sur un appui, jamais autrement), ou un texte et un fichier partagés depuis une autre appli.
 * Rien n'est gardé ici : tout part à la page, qui le lit sur le téléphone.
 * Évènement « recu » : { texte }, { nom, type, donnees en base64 } ou { souci: "gros" ou "illisible" }.
 */
@CapacitorPlugin(name = "Partage")
public class Partage extends Plugin {

    private static final int TEXTE_MAX = 200000, FICHIER_MAX = 8000000;

    @Override
    public void load() { recevoir(getActivity().getIntent()); }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        recevoir(intent);
    }

    private void recevoir(Intent i) {
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction()) || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        CharSequence t = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
        Uri u = IntentCompat.getParcelableExtra(i, Intent.EXTRA_STREAM, Uri.class);
        String type = i.getType();
        i.setAction(Intent.ACTION_MAIN); // reçu une fois, pas à chaque retour dans l'appli
        // Seulement les fichiers prêtés par une autre appli : jamais un chemin direct, qui pourrait viser les fichiers de Mon Cap.
        if (u != null && ContentResolver.SCHEME_CONTENT.equals(u.getScheme()) && u.getAuthority() != null && !u.getAuthority().contains(getContext().getPackageName())) { new Thread(() -> envoyer(lire(u, type))).start(); return; }
        if (t != null && t.length() > 0) envoyer(t.length() > TEXTE_MAX ? new JSObject().put("souci", "gros") : new JSObject().put("texte", t.toString()));
    }

    /** Gardé jusqu'à ce que la page soit prête à l'entendre. */
    private void envoyer(JSObject o) { notifyListeners("recu", o, true); }

    private JSObject lire(Uri u, String type) {
        ContentResolver c = getContext().getContentResolver();
        String nom = "fichier";
        try (Cursor k = c.query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (k != null && k.moveToFirst() && k.getString(0) != null) nom = k.getString(0);
        } catch (RuntimeException e) { /* sans nom, le fichier se lit quand même */ }
        try (InputStream f = c.openInputStream(u)) {
            if (f == null) return new JSObject().put("souci", "illisible");
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] m = new byte[65536];
            for (int n; (n = f.read(m)) > 0; ) { b.write(m, 0, n); if (b.size() > FICHIER_MAX) return new JSObject().put("souci", "gros"); }
            return new JSObject().put("nom", nom).put("type", type == null ? "" : type).put("donnees", Base64.encodeToString(b.toByteArray(), Base64.NO_WRAP));
        } catch (Exception e) { return new JSObject().put("souci", "illisible"); }
    }

    private ClipboardManager pressePapiers() { return (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE); }

    /** -> { texte } : ce que la personne a copié. Appelé par le bouton « Coller » seulement. Android prévient à l'écran que Mon Cap l'a lu. */
    @PluginMethod
    public void presse(PluginCall call) {
        ClipData d = pressePapiers().getPrimaryClip();
        CharSequence t = d != null && d.getItemCount() > 0 ? d.getItemAt(0).coerceToText(getContext()) : null;
        call.resolve(new JSObject().put("texte", t == null ? "" : t.toString()));
    }

    /** -> { quand } : l'heure de la dernière copie de texte, 0 si on ne sait pas. Le texte lui-même n'est pas lu. */
    @PluginMethod
    public void copie(PluginCall call) {
        ClipDescription d = pressePapiers().getPrimaryClipDescription();
        call.resolve(new JSObject().put("quand", d != null && d.hasMimeType("text/*") ? d.getTimestamp() : 0));
    }
}
