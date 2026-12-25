package fr.moncap.app;

import android.content.pm.ActivityInfo;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Portrait sur téléphone, libre sur tablette et écran pliant ouvert.
        if (getResources().getConfiguration().smallestScreenWidthDp < 600) setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        if (BuildConfig.VOCAL) registerPlugin(Oreille.class);
        registerPlugin(CerveauLocal.class);
        registerPlugin(Protection.class);
        registerPlugin(Partage.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Même fond que la page, clair ou sombre : pas d’éclair blanc au lancement.
        getBridge().getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.mp_page));
    }
}
