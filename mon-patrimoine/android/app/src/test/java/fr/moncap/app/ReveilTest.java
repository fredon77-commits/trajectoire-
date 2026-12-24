package fr.moncap.app;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/** Ce que Vosk 0.3.45 et le petit modèle français ont vraiment entendu sur des phrases lues par une voix de synthèse (espeak-ng). Pas une vraie voix. */
public class ReveilTest {

    private static void voir(boolean attendu, String phrase, String... entendu) {
        Reveil r = new Reveil();
        boolean oui = false;
        for (String x : entendu) oui |= r.appelle(x);
        assertEquals(phrase, attendu, oui);
    }

    private static void oui(String phrase, String... entendu) { voir(true, phrase, entendu); }
    private static void non(String phrase, String... entendu) { voir(false, phrase, entendu); }

    @Test
    public void onAppellePepite() {
        oui("Hé Pépite !", "{\"result\":[{\"conf\":0.974974,\"end\":1.02,\"start\":0.87,\"word\":\"hey\"},{\"conf\":0.96274,\"end\":1.44,\"start\":1.02,\"word\":\"pépite\"}],\"text\":\"hey pépite\"}");
        oui("Hey Pépite.", "{\"result\":[{\"conf\":0.967581,\"end\":1.02,\"start\":0.87,\"word\":\"hey\"},{\"conf\":0.963021,\"end\":1.47,\"start\":1.02,\"word\":\"pépite\"}],\"text\":\"hey pépite\"}");
        oui("Dis Pépite, ajoute une dépense.", "{\"result\":[{\"conf\":0.90055,\"end\":1.047079,\"start\":0.9,\"word\":\"dis\"},{\"conf\":0.946373,\"end\":1.44,\"start\":1.047079,\"word\":\"pépite\"},{\"conf\":1.0,\"end\":2.16,\"start\":1.56,\"word\":\"[unk]\"}],\"text\":\"dis pépite [unk]\"}", "{\"result\":[{\"conf\":0.783312,\"end\":2.49,\"start\":2.16,\"word\":\"[unk]\"}],\"text\":\"[unk]\"}");
        oui("Hey Pépite, combien il me reste ce mois-ci ?", "{\"result\":[{\"conf\":0.95099,\"end\":1.02,\"start\":0.87,\"word\":\"hey\"},{\"conf\":0.938283,\"end\":1.44,\"start\":1.02,\"word\":\"pépite\"},{\"conf\":0.796538,\"end\":2.16,\"start\":1.60227,\"word\":\"[unk]\"}],\"text\":\"hey pépite [unk]\"}", "{\"result\":[{\"conf\":1.0,\"end\":3.09,\"start\":2.175986,\"word\":\"[unk]\"}],\"text\":\"[unk]\"}");
    }

    @Test
    public void onNeLAppellePas() {
        non("On va manger des pépites de chocolat.", "{\"result\":[{\"conf\":0.776325,\"end\":1.416579,\"start\":1.002345,\"word\":\"[unk]\"},{\"conf\":0.829112,\"end\":1.477844,\"start\":1.416579,\"word\":\"hey\"},{\"conf\":0.912815,\"end\":1.91689,\"start\":1.56,\"word\":\"pépite\"},{\"conf\":1.0,\"end\":2.55,\"start\":1.91689,\"word\":\"[unk]\"}],\"text\":\"[unk] hey pépite [unk]\"}");
        non("J'ai acheté des cookies aux pépites de chocolat ce matin.", "{\"result\":[{\"conf\":1.0,\"end\":3.213294,\"start\":1.53,\"word\":\"[unk]\"}],\"text\":\"[unk]\"}");
        non("Hé Philippe, viens voir !", "{\"result\":[{\"conf\":0.876609,\"end\":1.02,\"start\":0.9,\"word\":\"hey\"},{\"conf\":0.921092,\"end\":1.41,\"start\":1.02,\"word\":\"philippe\"},{\"conf\":0.930573,\"end\":1.92,\"start\":1.56,\"word\":\"[unk]\"}],\"text\":\"hey philippe [unk]\"}", "{\"result\":[{\"conf\":0.834854,\"end\":2.22,\"start\":1.92,\"word\":\"[unk]\"}],\"text\":\"[unk]\"}");
        non("Et petite, elle faisait quoi ?", "{\"result\":[{\"conf\":0.901695,\"end\":1.02,\"start\":0.87,\"word\":\"hey\"},{\"conf\":0.740062,\"end\":1.41,\"start\":1.02,\"word\":\"petite\"},{\"conf\":0.516601,\"end\":1.70223,\"start\":1.492906,\"word\":\"hey\"},{\"conf\":0.781012,\"end\":2.16,\"start\":1.703321,\"word\":\"[unk]\"}],\"text\":\"hey petite hey [unk]\"}", "{\"result\":[{\"conf\":0.514501,\"end\":2.37,\"start\":2.16,\"word\":\"[unk]\"}],\"text\":\"[unk]\"}");
        non("Elle a dit pépite de chocolat, pas de caramel.", "{\"result\":[{\"conf\":1.0,\"end\":1.02,\"start\":0.9,\"word\":\"hey\"},{\"conf\":0.968014,\"end\":1.617916,\"start\":1.256969,\"word\":\"pépite\"},{\"conf\":1.0,\"end\":2.16,\"start\":1.710757,\"word\":\"[unk]\"}],\"text\":\"hey pépite [unk]\"}", "{\"result\":[{\"conf\":1.0,\"end\":3.24,\"start\":2.465744,\"word\":\"[unk]\"}],\"text\":\"[unk]\"}");
        non("Pépite.", "{\"result\":[{\"conf\":0.728839,\"end\":1.35,\"start\":0.9,\"word\":\"pépite\"}],\"text\":\"pépite\"}");
        non("C'est l'application Mon Cap avec Pépite dedans.", "{\"result\":[{\"conf\":0.994578,\"end\":2.140688,\"start\":1.26,\"word\":\"[unk]\"},{\"conf\":0.781514,\"end\":2.875833,\"start\":2.52,\"word\":\"pépite\"},{\"conf\":1.0,\"end\":3.27,\"start\":2.875833,\"word\":\"[unk]\"}],\"text\":\"[unk] pépite [unk]\"}");
    }

    @Test
    public void unAppelAuMilieuDUnePhraseNeComptePas() {
        String hey = "{\"result\":[{\"conf\":0.95,\"end\":4.10,\"start\":3.95,\"word\":\"hey\"},{\"conf\":1.0,\"end\":4.50,\"start\":4.10,\"word\":\"pépite\"}],\"text\":\"hey pépite\"}";
        oui("après un silence", hey);
        non("juste après d'autres mots", "{\"result\":[{\"conf\":1.0,\"end\":3.80,\"start\":2.00,\"word\":\"[unk]\"}],\"text\":\"[unk]\"}", hey);
        non("rien entendu", "", "{\"text\":\"\"}", (String) null);
    }
}
