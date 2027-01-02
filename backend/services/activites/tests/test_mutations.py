from datetime import datetime

import pytest

from app import db

WHEEL_FIELDS = """
  wheel
  spinsLeft
  draws { id activityId status at }
  outing
  outingDeparture
  outingDurations { activityId minutes }
  activityFilters
  maxDistanceKm
  searches
"""


@pytest.mark.parametrize(
    "mutation",
    [
        'mutation { setWheel(activityIds: ["bowling", "musee"]) { wheel } }',
        "mutation { spin { id activityId status at } }",
        'mutation { resolveDraw(drawId: "abc", status: AJOUTEE) { outing } }',
        'mutation { setOuting(activityIds: ["bowling"]) { outing } }',
        'mutation { setOutingSettings(departure: "14:00") { outingDeparture } }',
        'mutation { setActivityPreferences(filters: ["Gratuit"], maxDistanceKm: 5) { maxDistanceKm } }',
        'mutation { setSearches(searches: ["Bowling"]) { searches } }',
        "mutation { resetWheel { spinsLeft } }",
    ],
)
def test_toutes_mutations_protegees_sans_jeton(query, mutation):
    res = query(mutation)
    assert res.status_code == 200
    assert res.json()["errors"][0]["extensions"]["code"] == "UNAUTHENTICATED"


def test_set_wheel_valide_et_erreurs(query, auth):
    q = f"mutation ($ids: [ID!]!) {{ setWheel(activityIds: $ids) {{ {WHEEL_FIELDS} }} }}"

    # Valide + préserve l'ordre
    body = query(q, auth(), ids=["cinema", "bowling", "musee"]).json()
    assert "errors" not in body
    assert body["data"]["setWheel"]["wheel"] == ["cinema", "bowling", "musee"]

    # Trop peu (< 2)
    err = query(q, auth(), ids=["bowling"]).json()["errors"][0]
    assert err["extensions"]["code"] == "INVALID_REQUEST"

    # Trop (> 12)
    err = query(q, auth(), ids=[f"a{i}" for i in range(13)]).json()["errors"][0]
    assert err["extensions"]["code"] == "INVALID_REQUEST"

    # Doublons
    err = query(q, auth(), ids=["bowling", "bowling"]).json()["errors"][0]
    assert err["extensions"]["code"] == "INVALID_REQUEST"

    # ID inconnu
    err = query(q, auth(), ids=["bowling", "inconnue"]).json()["errors"][0]
    assert err["extensions"]["code"] == "INVALID_REQUEST"


def test_spin_quota_eligible_et_no_spins_left(query, auth):
    spin_q = "mutation ($e: [ID!]) { spin(eligibleIds: $e) { id activityId status at } }"

    # Tirage ciblé via eligibleIds
    body = query(spin_q, auth(), e=["musee"]).json()
    assert "errors" not in body
    draw = body["data"]["spin"]
    assert draw["activityId"] == "musee"
    assert draw["status"] == "PROPOSEE"
    # Vérifie que `at` est bien une date ISO 8601 valide
    datetime.fromisoformat(draw["at"])

    # Repli sur la roue si aucun eligibleId n'est dans la roue
    body2 = query(spin_q, auth(), e=["inconnue"]).json()
    assert "errors" not in body2
    assert body2["data"]["spin"]["activityId"] is not None

    # 3 tirages supplémentaires → total 5 tirages utilisés
    for _ in range(3):
        assert "errors" not in query(spin_q, auth()).json()

    ws = query("{ wheelState { spinsLeft draws { id } } }", auth()).json()["data"]["wheelState"]
    assert ws["spinsLeft"] == 0
    assert len(ws["draws"]) == 5

    # 6e tirage → NO_SPINS_LEFT
    err = query(spin_q, auth()).json()["errors"][0]
    assert err["extensions"]["code"] == "NO_SPINS_LEFT"


def test_spin_roue_deja_dans_sortie_et_bascule_6h(query, auth):
    # Mettre une roue de 2 activités et les placer toutes les deux dans la sortie
    assert "errors" not in query(
        'mutation { setWheel(activityIds: ["bowling", "musee"]) { wheel } }', auth()
    ).json()
    assert "errors" not in query(
        'mutation { setOuting(activityIds: ["bowling", "musee"]) { outing } }', auth()
    ).json()

    err = query("mutation { spin { id } }", auth()).json()["errors"][0]
    assert err["extensions"]["code"] == "INVALID_REQUEST"

    # Retirer une activité et épuiser les 5 tirages puis simuler un jour précédent en base
    assert "errors" not in query('mutation { setOuting(activityIds: ["bowling"]) { outing } }', auth()).json()
    for _ in range(5):
        res = query("mutation { spin { activityId } }", auth()).json()
        assert res["data"]["spin"]["activityId"] == "musee"

    assert query("mutation { spin { id } }", auth()).json()["errors"][0]["extensions"]["code"] == "NO_SPINS_LEFT"

    db.get_db()["wheel_states"].update_one({"_id": "user-1"}, {"$set": {"spinsDay": "2020-01-01"}})
    res_next_day = query("mutation { spin { id activityId } }", auth()).json()
    assert "errors" not in res_next_day
    assert res_next_day["data"]["spin"]["activityId"] == "musee"
    ws = query("{ wheelState { spinsLeft } }", auth()).json()["data"]["wheelState"]
    assert ws["spinsLeft"] == 4


def test_resolve_draw_ajoutee_relancee_et_isolation(query, auth):
    resolve_q = f"mutation ($id: ID!, $s: DrawStatus!) {{ resolveDraw(drawId: $id, status: $s) {{ {WHEEL_FIELDS} }} }}"

    d1 = query('mutation { spin(eligibleIds: ["bowling"]) { id activityId } }', auth()).json()["data"]["spin"]
    # Rejeter PROPOSEE
    err = query(resolve_q, auth(), id=d1["id"], s="PROPOSEE").json()["errors"][0]
    assert err["extensions"]["code"] == "INVALID_REQUEST"

    # Un autre utilisateur ne peut pas résoudre le tirage de user-1
    err_other = query(resolve_q, auth(sub="user-2"), id=d1["id"], s="AJOUTEE").json()["errors"][0]
    assert err_other["extensions"]["code"] == "NOT_FOUND"

    # user-1 accepte le tirage → ajouté à outing
    ws = query(resolve_q, auth(), id=d1["id"], s="AJOUTEE").json()["data"]["resolveDraw"]
    assert "bowling" in ws["outing"]
    assert ws["draws"][0]["status"] == "AJOUTEE"

    # Changer vers un autre statut après résolution → INVALID_REQUEST
    err_flip = query(resolve_q, auth(), id=d1["id"], s="RELANCEE").json()["errors"][0]
    assert err_flip["extensions"]["code"] == "INVALID_REQUEST"

    # Nouveau tirage → RELANCEE n'ajoute pas à outing
    d2 = query('mutation { spin(eligibleIds: ["musee"]) { id activityId } }', auth()).json()["data"]["spin"]
    ws2 = query(resolve_q, auth(), id=d2["id"], s="RELANCEE").json()["data"]["resolveDraw"]
    assert "musee" not in ws2["outing"]
    assert ws2["draws"][0]["status"] == "RELANCEE"

    # ID inexistant → NOT_FOUND
    err_missing = query(resolve_q, auth(), id="inexistant", s="RELANCEE").json()["errors"][0]
    assert err_missing["extensions"]["code"] == "NOT_FOUND"


def test_set_outing_et_settings(query, auth):
    outing_q = f"mutation ($ids: [ID!]!) {{ setOuting(activityIds: $ids) {{ {WHEEL_FIELDS} }} }}"
    settings_q = f"mutation ($dep: String, $dur: [DurationInput!]) {{ setOutingSettings(departure: $dep, durations: $dur) {{ {WHEEL_FIELDS} }} }}"

    # Ajout + ordre
    ws = query(outing_q, auth(), ids=["musee", "bowling"]).json()["data"]["setOuting"]
    assert ws["outing"] == ["musee", "bowling"]

    # Doublon et inconnu rejetés
    assert query(outing_q, auth(), ids=["musee", "musee"]).json()["errors"][0]["extensions"]["code"] == "INVALID_REQUEST"
    assert query(outing_q, auth(), ids=["inconnue"]).json()["errors"][0]["extensions"]["code"] == "INVALID_REQUEST"

    # Vidage autorisé
    assert query(outing_q, auth(), ids=[]).json()["data"]["setOuting"]["outing"] == []

    # Réglages heure + durées
    ws = query(
        settings_q,
        auth(),
        dep="15:30",
        dur=[{"activityId": "bowling", "minutes": 120}, {"activityId": "musee", "minutes": 75}],
    ).json()["data"]["setOutingSettings"]
    assert ws["outingDeparture"] == "15:30"
    assert sorted(ws["outingDurations"], key=lambda x: x["activityId"]) == [
        {"activityId": "bowling", "minutes": 120},
        {"activityId": "musee", "minutes": 75},
    ]

    # Remplacement complet par [] efface les durées personnalisées tout en gardant departure
    ws_cleared = query(settings_q, auth(), dur=[]).json()["data"]["setOutingSettings"]
    assert ws_cleared["outingDeparture"] == "15:30"
    assert ws_cleared["outingDurations"] == []

    # Erreurs : heure invalide, durée hors bornes, activité inconnue
    assert query(settings_q, auth(), dep="25:00").json()["errors"][0]["extensions"]["code"] == "INVALID_REQUEST"
    assert query(settings_q, auth(), dep="14h00").json()["errors"][0]["extensions"]["code"] == "INVALID_REQUEST"
    assert (
        query(settings_q, auth(), dur=[{"activityId": "bowling", "minutes": 10}]).json()["errors"][0]["extensions"]["code"]
        == "INVALID_REQUEST"
    )
    assert (
        query(settings_q, auth(), dur=[{"activityId": "bowling", "minutes": 300}]).json()["errors"][0]["extensions"]["code"]
        == "INVALID_REQUEST"
    )
    assert (
        query(settings_q, auth(), dur=[{"activityId": "inconnue", "minutes": 60}]).json()["errors"][0]["extensions"]["code"]
        == "INVALID_REQUEST"
    )


def test_preferences_recherches_et_reset_wheel(query, auth):
    pref_q = f"mutation ($f: [String!]!, $d: Float!) {{ setActivityPreferences(filters: $f, maxDistanceKm: $d) {{ {WHEEL_FIELDS} }} }}"
    search_q = f"mutation ($s: [String!]!) {{ setSearches(searches: $s) {{ {WHEEL_FIELDS} }} }}"

    # Préférences valides (déduplique les filtres)
    ws = query(pref_q, auth(), f=["Gratuit", "En intérieur", "Gratuit"], d=8.5).json()["data"]["setActivityPreferences"]
    assert ws["activityFilters"] == ["Gratuit", "En intérieur"]
    assert ws["maxDistanceKm"] == 8.5

    # Préférences invalides
    assert query(pref_q, auth(), f=["FiltreBidon"], d=5.0).json()["errors"][0]["extensions"]["code"] == "INVALID_REQUEST"
    assert query(pref_q, auth(), f=[], d=0.5).json()["errors"][0]["extensions"]["code"] == "INVALID_REQUEST"
    assert query(pref_q, auth(), f=[], d=30.0).json()["errors"][0]["extensions"]["code"] == "INVALID_REQUEST"

    # Recherches : trim, déduplication insensible à la casse, max 6
    ws_s = query(
        search_q,
        auth(),
        s=["  Bowling ", "", "bowling", "Musée", "Escape", "Karting", "Bar", "Cinéma", "Patinoire"],
    ).json()["data"]["setSearches"]
    assert ws_s["searches"] == ["Bowling", "Musée", "Escape", "Karting", "Bar", "Cinéma"]

    # Modification pour user-2 afin de vérifier que resetWheel n'affecte pas user-2
    assert "errors" not in query('mutation { setOuting(activityIds: ["cinema"]) { outing } }', auth(sub="user-2")).json()
    assert "errors" not in query("mutation { spin { id } }", auth()).json()

    # Reset user-1
    ws_reset = query(f"mutation {{ resetWheel {{ {WHEEL_FIELDS} }} }}", auth()).json()["data"]["resetWheel"]
    assert len(ws_reset["wheel"]) == 8
    assert ws_reset["spinsLeft"] == 5
    assert ws_reset["draws"] == []
    assert ws_reset["outing"] == []
    assert ws_reset["outingDeparture"] == "13:40"
    assert ws_reset["outingDurations"] == []
    assert ws_reset["maxDistanceKm"] == 4.5
    assert ws_reset["searches"] == []

    # user-2 intact
    ws2 = query("{ wheelState { outing } }", auth(sub="user-2")).json()["data"]["wheelState"]
    assert ws2["outing"] == ["cinema"]
