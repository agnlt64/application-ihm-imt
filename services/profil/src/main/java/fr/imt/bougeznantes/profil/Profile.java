package fr.imt.bougeznantes.profil;

import java.util.List;

record Profile(
        String id,
        String pseudo,
        List<String> favLines,
        List<String> favStops,
        List<String> issueFilters,
        TripAlerts tripAlerts) {}
