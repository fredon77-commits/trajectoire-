package fr.moncap.app;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Décide si la personne vient d'appeler Pépite, d'après ce que Vosk a entendu (son JSON, avec le temps et la confiance de chaque mot).
 * Le texte seul ne suffit pas : « des pépites de chocolat » ressort parfois en « hey pépite ». Sans rien d'Android, pour être testé à part.
 */
final class Reveil {
    /** Des mots voisins, là pour attirer ce qui n'est pas un appel. */
    static final String GRAMMAIRE = "[\"hé pépite\",\"hey pépite\",\"dis pépite\",\"pépite\",\"les pépites\",\"des pépites\",\"aux pépites\",\"une pépite\",\"dit pépite\",\"et petite\",\"petite\",\"petit\",\"pépé\",\"appétit\",\"philippe\",\"dis moi\",\"dis papa\",\"[unk]\"]";
    private static final double APPEL = 0.6, NOM = 0.85, COLLE = 0.16, AVANT = 0.45, APRES = 0.07;
    private static final Pattern MOT = Pattern.compile("\\{[^{}]*\"conf\"\\s*:\\s*([0-9.eE+-]+)[^{}]*\"end\"\\s*:\\s*([0-9.eE+-]+)[^{}]*\"start\"\\s*:\\s*([0-9.eE+-]+)[^{}]*\"word\"\\s*:\\s*\"([^\"]*)\"[^{}]*\\}");

    private static final class Mot { double sur, debut, fin; String mot; }

    private double finAvant = -10;

    private static List<Mot> mots(String json) {
        List<Mot> r = new ArrayList<>();
        Matcher m = MOT.matcher(json == null ? "" : json);
        while (m.find()) {
            Mot x = new Mot();
            x.sur = Double.parseDouble(m.group(1)); x.fin = Double.parseDouble(m.group(2)); x.debut = Double.parseDouble(m.group(3)); x.mot = m.group(4);
            r.add(x);
        }
        return r;
    }

    /** Vrai si cette phrase finie contient « Hé Pépite », « Hey Pépite » ou « Dis Pépite », dit franchement, après un silence, et pas au milieu d'une autre phrase. */
    boolean appelle(String json) {
        List<Mot> L = mots(json);
        boolean oui = false;
        for (int i = 0; i < L.size(); i++) {
            Mot a = L.get(i);
            double avant = i > 0 ? L.get(i - 1).fin : finAvant;
            if (i + 1 < L.size() && !oui) {
                Mot p = L.get(i + 1), suite = i + 2 < L.size() ? L.get(i + 2) : null;
                oui = (a.mot.equals("hé") || a.mot.equals("hey") || a.mot.equals("dis")) && p.mot.equals("pépite") && a.sur >= APPEL && p.sur >= NOM
                    && p.debut - a.fin <= COLLE && a.debut - avant >= AVANT && (suite == null || suite.debut - p.fin >= APRES);
            }
        }
        if (!L.isEmpty()) finAvant = L.get(L.size() - 1).fin;
        return oui;
    }
}
