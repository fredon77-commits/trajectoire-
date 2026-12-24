package fr.moncap.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.view.WindowManager;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricManager.Authenticators;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.UnrecoverableKeyException;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * L'ouverture par empreinte ou par visage. La clé de Mon Cap est chiffrée par une clé qui ne sort jamais du coffre d'Android (Keystore) :
 * Android ne la prête qu'après une biométrie « forte », une fois par geste, et la détruit si quelqu'un ajoute une empreinte au téléphone.
 * L'empreinte elle-même n'est jamais vue par l'appli.
 * Refus : « annule », « changee » (il faut recommencer avec le mot de passe), « bloquee » (trop d'essais), « absent ».
 */
@CapacitorPlugin(name = "Protection")
public class Protection extends Plugin {

    private static final String COFFRE = "AndroidKeyStore", CLE = "mon-cap-empreinte", SECRET = "secret", ESSAIS = "essais";
    private static final int FORTE = Authenticators.BIOMETRIC_STRONG;
    private BiometricPrompt fenetre;

    private interface Suite { void faire(Cipher c) throws GeneralSecurityException; }

    private SharedPreferences memoire() { return getContext().getSharedPreferences("protection", Context.MODE_PRIVATE); }

    /** -> { etat } : « pret », « aucune » (rien d'enregistré dans le téléphone) ou « absent ». */
    @PluginMethod
    public void etat(PluginCall call) {
        int r = BiometricManager.from(getContext()).canAuthenticate(FORTE);
        boolean pret = r == BiometricManager.BIOMETRIC_SUCCESS || r == BiometricManager.BIOMETRIC_ERROR_LOCKOUT;
        call.resolve(new JSObject().put("etat", pret ? "pret" : r == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED ? "aucune" : "absent"));
    }

    /** { secret } : le range, après une empreinte. */
    @PluginMethod
    public void confier(PluginCall call) {
        String secret = call.getString("secret", "");
        if (secret == null || secret.isEmpty()) { call.reject("rien à garder", "absent"); return; }
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, neuve());
            montrer(call, c, "Activer l’ouverture par empreinte", (sur) -> {
                byte[] boite = sur.doFinal(secret.getBytes(StandardCharsets.UTF_8));
                if (memoire().edit().putString(SECRET, texte(sur.getIV()) + "." + texte(boite)).commit()) call.resolve(); else call.reject("mémoire pleine", "absent");
            });
        } catch (Exception e) { oublierTout(); call.reject("indisponible", "absent"); }
    }

    /** -> { secret }, après une empreinte. */
    @PluginMethod
    public void demander(PluginCall call) {
        String[] garde = memoire().getString(SECRET, "").split("\\.");
        if (garde.length != 2) { call.reject("rien de gardé", "absent"); return; }
        try {
            KeyStore coffre = KeyStore.getInstance(COFFRE); coffre.load(null);
            SecretKey k = (SecretKey) coffre.getKey(CLE, null);
            if (k == null) throw new UnrecoverableKeyException("clé retirée par Android");
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, k, new GCMParameterSpec(128, octets(garde[0])));
            montrer(call, c, "Ouvrir Mon Cap", (sur) -> call.resolve(new JSObject().put("secret", new String(sur.doFinal(octets(garde[1])), StandardCharsets.UTF_8))));
        } catch (KeyPermanentlyInvalidatedException | UnrecoverableKeyException e) { oublierTout(); call.reject("les empreintes ont changé", "changee");
        } catch (Exception e) { call.reject("indisponible", "absent"); }
    }

    @PluginMethod
    public void oublier(PluginCall call) { oublierTout(); call.resolve(); }

    /** { oui } : cache l'appli dans la liste des applis récentes. Avant Android 13, cela empêche aussi les captures d'écran. */
    @PluginMethod
    public void voiler(PluginCall call) {
        boolean oui = Boolean.TRUE.equals(call.getBoolean("oui", false));
        getActivity().runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) getActivity().setRecentsScreenshotEnabled(!oui);
            else if (oui) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    /** { texte } : les essais ratés, écrits sur le disque avant de répondre. */
    @PluginMethod
    public void noter(PluginCall call) {
        String t = call.getString("texte", "");
        if (memoire().edit().putString(ESSAIS, t == null || t.length() > 400 ? "" : t).commit()) call.resolve(); else call.reject("mémoire pleine", "absent");
    }

    @PluginMethod
    public void relire(PluginCall call) { call.resolve(new JSObject().put("texte", memoire().getString(ESSAIS, ""))); }

    private SecretKey neuve() throws GeneralSecurityException {
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(CLE, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256)
            .setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true);
        // Une empreinte à chaque usage. Avant Android 11, c'est déjà la règle quand aucune durée n'est donnée.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) b.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, COFFRE);
        g.init(b.build());
        return g.generateKey();
    }

    private void oublierTout() {
        memoire().edit().remove(SECRET).commit();
        try { KeyStore coffre = KeyStore.getInstance(COFFRE); coffre.load(null); coffre.deleteEntry(CLE); } catch (Exception e) { /* déjà partie */ }
    }

    private void montrer(PluginCall call, Cipher c, String titre, Suite suite) {
        getActivity().runOnUiThread(() -> {
            // Appli déjà en arrière-plan : androidx n'afficherait rien et ne répondrait jamais.
            if (fenetre != null || getActivity().getSupportFragmentManager().isStateSaved()) { call.reject("pas maintenant", "annule"); return; }
            try {
                fenetre = new BiometricPrompt(getActivity(), ContextCompat.getMainExecutor(getContext()), new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult r) {
                        fenetre = null;
                        try { suite.faire(r.getCryptoObject().getCipher()); } catch (GeneralSecurityException | RuntimeException e) { call.reject("indisponible", "absent"); }
                    }

                    @Override
                    public void onAuthenticationError(int code, @NonNull CharSequence dit) {
                        fenetre = null;
                        boolean trop = code == BiometricPrompt.ERROR_LOCKOUT || code == BiometricPrompt.ERROR_LOCKOUT_PERMANENT;
                        boolean non = code == BiometricPrompt.ERROR_NEGATIVE_BUTTON || code == BiometricPrompt.ERROR_USER_CANCELED || code == BiometricPrompt.ERROR_CANCELED || code == BiometricPrompt.ERROR_TIMEOUT;
                        call.reject("refusé", trop ? "bloquee" : non ? "annule" : "absent");
                    }
                });
                fenetre.authenticate(new BiometricPrompt.PromptInfo.Builder().setTitle(titre).setNegativeButtonText("Annuler").setAllowedAuthenticators(FORTE).setConfirmationRequired(false).build(), new BiometricPrompt.CryptoObject(c));
            } catch (RuntimeException e) { fenetre = null; call.reject("indisponible", "absent"); }
        });
    }

    private static String texte(byte[] o) { return Base64.encodeToString(o, Base64.NO_WRAP); }
    private static byte[] octets(String t) { return Base64.decode(t, Base64.NO_WRAP); }
}
