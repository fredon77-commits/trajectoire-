package fr.moncap.app;

import android.content.Context;

/** Version sans le moteur Vosk, prise par build.gradle quand le modèle français n'a pas été posé : « Hey Pépite » reste caché. */
final class Vosk {
    interface Sortie { void pret(); void partiel(String t); void phrase(String t); void niveau(float v); void appel(); void erreur(String code); }

    Vosk(Context c) { }
    boolean present() { return false; }
    void demarrer(String grammaire, boolean reveil, Sortie s) { s.erreur("absent"); }
    void arreter(boolean derniers, Runnable apres) { if (apres != null) apres.run(); }
    void fermer() { }
}
