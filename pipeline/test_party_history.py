"""Run with: python -m pipeline.test_party_history"""
from pipeline.preprocess import build_member_party_history, party_on

BIO = (
    "<m><constituency>Folketingsmedlem for Danmarksdemokraterne i Fyns Storkreds fra 18. august 2022. </constituency>"
    "<constituency>Folketingsmedlem for Dansk Folkeparti i Fyns Storkreds\xa015. september 2011 - 24. juni 2022.</constituency>"
    "<constituency>Folketingsmedlem for Uden for folketingsgrupperne i Fyns Storkreds, 25. juni 2022 – 17. august 2022. </constituency>"
    "<substitute>Midlertidigt folketingsmedlem for Dansk Folkeparti i Fyns Amtskreds, 1. marts 2006 – 1. april 2006.</substitute></m>"
)


def _party(id_: int, short: str, navn: str) -> dict:
    return {"id": id_, "typeid": 4, "gruppenavnkort": short, "navn": navn}


def _member_of(party_id: int, start: str, end: str | None) -> dict:
    return {
        "fraaktørid": 1, "tilaktørid": party_id, "startdato": start, "slutdato": end,
        "AktørAktørRolle": {"rolle": "medlem"},
    }


members = [
    {"id": 1, "typeid": 5, "navn": "A", "biografi": BIO},
    _party(10, "DD", "Danmarksdemokraterne – Inger Støjberg"),
    _party(11, "UFG", "fejloprettet"),
    _party(12, "DF", "Dansk Folkeparti"),
]
relations = [
    _member_of(12, "2015-06-18T00:00:00", None),  # left open by Folketinget
    _member_of(10, "2022-11-01T00:00:00", None),
    _member_of(11, "2027-10-05T00:00:00", None),
]
history = build_member_party_history(members, relations, {1})["1"]
timeline = history["timeline"]

assert history["distinctParties"] == ["DD", "DF", "UFG"], history
assert party_on(timeline, "2006-03-15", None) == "DF"
assert party_on(timeline, "2022-06-24", None) == "DF"
assert party_on(timeline, "2022-06-25", None) == "UFG"
assert party_on(timeline, "2022-08-17", None) == "UFG"
assert party_on(timeline, "2022-08-18", None) == "DD"
assert party_on(timeline, "2028-01-01", None) == "DD"
assert party_on(timeline, "2001-01-01", "DD") == "DD"
print("ok")
