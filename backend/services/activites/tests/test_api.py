from datetime import datetime
from zoneinfo import ZoneInfo

from app import db, repository
from app.config import current_spin_day

WHEEL_FULL = """
{
  wheelState {
    wheel
    spinsLeft
    draws { id activityId status at }
    outing
    outingDeparture
    outingDurations { activityId minutes }
    activityFilters
    maxDistanceKm
    searches
  }
}
"""


def test_health(client):
    assert client.get("/health").json() == {"status": "ok", "service": "activites"}


def test_catalogue_public(query):
    body = query("{ activities { id shortName distanceKm co2SavedKg position } categories { name fg bg } }").json()
    assert "errors" not in body
    assert len(body["data"]["activities"]) == 9
    assert body["data"]["activities"][0]["shortName"] == "Bowling"
    assert body["data"]["activities"][0]["position"] == [-1.5225, 47.2782]
    assert len(body["data"]["categories"]) == 5


def test_filtres_combines(query):
    q = "query ($c: String, $d: Float, $t: [String!]) { activities(category: $c, maxDistanceKm: $d, tags: $t) { id } }"

    def ids(**v):
        return [a["id"] for a in query(q, **v).json()["data"]["activities"]]

    assert ids(c="Culture") == ["musee", "cinema"]
    assert ids(d=2.4) == ["bowling", "escape"]
    assert ids(d=2.4, t=["sport"]) == ["bowling"]


def test_activity_filters_et_config_publics(query):
    q = """
    {
      activityFilters
      config {
        dailySpins
        tripAlerts { leadMinutes }
        wheel { min max }
        activityDistance { min max step }
        outing {
          departure
          start
          firstLeg { line minutes }
          walkBetweenMinutes
          gapMinutes
          returnMinutes
          defaultDurationMinutes
          durationByCategory { category minutes }
          co2PerTripKg
        }
      }
    }
    """
    body = query(q).json()
    assert "errors" not in body
    assert len(body["data"]["activityFilters"]) == 10
    assert "Gratuit" in body["data"]["activityFilters"]

    cfg = body["data"]["config"]
    assert cfg["dailySpins"] == 5
    assert cfg["tripAlerts"]["leadMinutes"] == [1, 2, 5]
    assert cfg["wheel"] == {"min": 2, "max": 12}
    assert cfg["activityDistance"] == {"min": 1.0, "max": 25.0, "step": 0.5}
    assert cfg["outing"]["departure"] == "13:40"
    assert cfg["outing"]["firstLeg"] == {"line": "C6", "minutes": 12}
    assert cfg["outing"]["durationByCategory"] == [{"category": "Balade", "minutes": 60}]
    assert cfg["outing"]["co2PerTripKg"] == 0.9


def test_roue_avec_jeton_nouvel_utilisateur(query, auth):
    body = query(WHEEL_FULL, auth()).json()
    assert "errors" not in body
    ws = body["data"]["wheelState"]
    assert len(ws["wheel"]) == 8
    assert ws["spinsLeft"] == 5
    assert ws["draws"] == []
    assert ws["outing"] == []
    assert ws["outingDeparture"] == "13:40"
    assert ws["outingDurations"] == []
    assert ws["maxDistanceKm"] == 4.5
    assert ws["searches"] == []
    assert "Activités en groupe" in ws["activityFilters"]


def test_roue_sans_jeton(query):
    res = query(WHEEL_FULL)
    assert res.status_code == 200
    assert res.json()["errors"][0]["extensions"]["code"] == "UNAUTHENTICATED"


def test_jeton_invalide_refuse_avant_graphql(query, auth):
    bad = [
        {"Authorization": "Bearer n-importe-quoi"},
        {"Authorization": "Bearer "},
        auth(secret="un-autre-secret-0123456789-0123456789"),
        auth(exp=1),
        auth(iss="quelqu-un-d-autre"),
    ]
    for headers in bad:
        res = query("{ categories { name } }", headers)
        assert res.status_code == 401
        assert res.json()["error"]["code"] == "UNAUTHENTICATED"


def test_isolation_utilisateurs_wheel_state(query, auth):
    assert "errors" not in query(WHEEL_FULL, auth(sub="user-1")).json()
    assert "errors" not in query(WHEEL_FULL, auth(sub="user-2")).json()

    db.get_db()["wheel_states"].update_one({"_id": "user-1"}, {"$set": {"spinsUsed": 4, "outing": ["bowling"]}})

    ws1 = query(WHEEL_FULL, auth(sub="user-1")).json()["data"]["wheelState"]
    ws2 = query(WHEEL_FULL, auth(sub="user-2")).json()["data"]["wheelState"]
    assert ws1["spinsLeft"] == 1
    assert ws1["outing"] == ["bowling"]
    assert ws2["spinsLeft"] == 5
    assert ws2["outing"] == []


def test_reinitialisation_quota_changement_de_jour_6h(query, auth):
    paris = ZoneInfo("Europe/Paris")
    # Hiver (CET) : 05:59 = veille, 06:00 = jour même
    assert current_spin_day(datetime(2027, 1, 10, 5, 59, tzinfo=paris)) == "2027-01-09"
    assert current_spin_day(datetime(2027, 1, 10, 6, 0, tzinfo=paris)) == "2027-01-10"
    # Été (CEST, jour de passage à l'heure d'été) : 05:59 = veille, 06:00 = jour même
    assert current_spin_day(datetime(2027, 3, 28, 5, 59, tzinfo=paris)) == "2027-03-27"
    assert current_spin_day(datetime(2027, 3, 28, 6, 0, tzinfo=paris)) == "2027-03-28"

    # Intégration MongoDB : un état de la veille avec 5 tirages utilisés est remis à 5 aujourd'hui
    assert "errors" not in query(WHEEL_FULL, auth(sub="user-rollover")).json()
    db.get_db()["wheel_states"].update_one(
        {"_id": "user-rollover"},
        {"$set": {"spinsUsed": 5, "spinsDay": "2020-01-01"}},
    )
    ws = query(WHEEL_FULL, auth(sub="user-rollover")).json()["data"]["wheelState"]
    assert ws["spinsLeft"] == 5
    stored = db.get_db()["wheel_states"].find_one({"_id": "user-rollover"})
    assert stored["spinsUsed"] == 0
    assert stored["spinsDay"] == current_spin_day()


def test_erreur_interne_masquee(query, monkeypatch):
    def boom(*_args, **_kwargs):
        raise RuntimeError("detail technique confidentiel MongoDB")

    monkeypatch.setattr(repository, "find_categories", boom)
    res = query("{ categories { name } }")
    assert res.status_code == 200
    err = res.json()["errors"][0]
    assert err["extensions"]["code"] == "INTERNAL_ERROR"
    assert err["message"] == "Erreur interne."
    assert "confidentiel" not in err["message"]
