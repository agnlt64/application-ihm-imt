"""Câblage du schéma Ariadne (activites.graphql + resolvers.py)."""

from pathlib import Path

from ariadne import MutationType, ObjectType, QueryType, load_schema_from_path, make_executable_schema

from app import resolvers as r

BASE_DIR = Path(__file__).resolve().parent

type_defs = load_schema_from_path(BASE_DIR / "activites.graphql")
query = QueryType()
mutation = MutationType()
activity = ObjectType("Activity")
outing_config = ObjectType("OutingConfig")

query.set_field("activities", r.activities)
query.set_field("categories", r.categories)
query.set_field("activityFilters", r.activity_filters)
query.set_field("config", r.config)
query.set_field("wheelState", r.wheel_state)

mutation.set_field("setWheel", r.set_wheel)
mutation.set_field("spin", r.spin)
mutation.set_field("resolveDraw", r.resolve_draw)
mutation.set_field("setOuting", r.set_outing)
mutation.set_field("setOutingSettings", r.set_outing_settings)
mutation.set_field("setActivityPreferences", r.set_activity_preferences)
mutation.set_field("setSearches", r.set_searches)
mutation.set_field("resetWheel", r.reset_wheel)

activity.set_field("co2SavedKg", r.resolve_activity_co2)
outing_config.set_field("co2PerTripKg", r.resolve_outing_co2)

schema = make_executable_schema(
    type_defs,
    query,
    mutation,
    activity,
    outing_config,
    convert_names_case=True,
)
