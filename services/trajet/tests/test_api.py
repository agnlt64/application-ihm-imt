def test_health(client):
    assert client.get("/health").json() == {"status": "ok", "service": "trajet"}


def test_lines_est_public(client):
    res = client.get("/lines")
    assert res.status_code == 200
    assert res.json()[0] == {
        "code": "T1",
        "mode": "tram",
        "color": "#007A45",
        "name": "François Mitterrand / Jamet ↔ Beaujoire / Babinière",
    }


def test_recent_trips_avec_jeton(client, auth):
    res = client.get("/trips/recent", headers=auth())
    assert res.status_code == 200
    assert res.json()[0]["from"] == "Place Royale"


def test_recent_trips_refuse_un_jeton_absent_ou_invalide(client, auth):
    bad = [
        {},
        {"Authorization": "Bearer n-importe-quoi"},
        auth(secret="un-autre-secret-0123456789-0123456789"),
        auth(exp=1),
        auth(iss="quelqu-un-d-autre"),
    ]
    for headers in bad:
        res = client.get("/trips/recent", headers=headers)
        assert res.status_code == 401
        assert res.json()["error"]["code"] == "UNAUTHENTICATED"


def test_route_inconnue(client):
    res = client.get("/inconnue")
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "NOT_FOUND"
