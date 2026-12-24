package fr.imt.bougeznantes.profil;

import java.util.List;

record ProfileDefaults(
        String pseudo,
        List<String> favLines,
        List<String> favStops,
        List<String> issueFilters,
        TripAlerts tripAlerts) {}
