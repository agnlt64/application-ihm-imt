import pytest

WHEEL = "{ wheelState { wheel spinsLeft outing } }"


@pytest.fixture
def query(client):
    def run(q: str, headers: dict | None = None, **variables):
        return client.post("/graphql", json={"query": q, "variables": variables}, headers=headers or {})

    return run


def test_health(client):
    assert client.get("/health").json() == {"status": "ok", "service": "activites"}


def test_catalogue_public(query):
    body = query("{ activities { id shortName distanceKm co2SavedKg position } categories { name fg bg } }").json()
    assert "errors" not in body
    assert len(body["data"]["activities"]) == 9
    assert body["data"]["activities"][0]["shortName"] == "Bowling"
    assert len(body["data"]["categories"]) == 5


def test_filtres_combines(query):
    q = "query ($c: String, $d: Float, $t: [String!]) { activities(category: $c, maxDistanceKm: $d, tags: $t) { id } }"

    def ids(**v):
        return [a["id"] for a in query(q, **v).json()["data"]["activities"]]

    assert ids(c="Culture") == ["musee", "cinema"]
    assert ids(d=2.4) == ["bowling", "escape"]
    assert ids(d=2.4, t=["sport"]) == ["bowling"]


def test_roue_avec_jeton(query, auth):
    body = query(WHEEL, auth()).json()
    assert "errors" not in body
    assert body["data"]["wheelState"]["spinsLeft"] == 3


def test_roue_sans_jeton(query):
    res = query(WHEEL)
    assert res.status_code == 200
    assert res.json()["errors"][0]["extensions"]["code"] == "UNAUTHENTICATED"


def test_jeton_invalide_refuse_avant_graphql(query, auth):
    bad = [
        {"Authorization": "Bearer n-importe-quoi"},
        auth(secret="un-autre-secret-0123456789-0123456789"),
        auth(exp=1),
        auth(iss="quelqu-un-d-autre"),
    ]
    for headers in bad:
        res = query("{ categories { name } }", headers)
        assert res.status_code == 401
        assert res.json()["error"]["code"] == "UNAUTHENTICATED"
