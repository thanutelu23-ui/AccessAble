from sqlalchemy import Engine, inspect, text

from app.models import Base


def initialize_database(engine: Engine) -> None:
    if engine.dialect.name != "sqlite":
        Base.metadata.create_all(bind=engine)
        return

    tables = set(inspect(engine).get_table_names())
    if "users" in tables:
        existing_columns = {
            column["name"] for column in inspect(engine).get_columns("users")
        }
        additions = {
            "role": "ALTER TABLE users ADD COLUMN role VARCHAR(16) NOT NULL DEFAULT 'user'",
            "preferred_language": (
                "ALTER TABLE users ADD COLUMN preferred_language "
                "VARCHAR(5) NOT NULL DEFAULT 'en-IN'"
            ),
            "accessibility_needs": (
                "ALTER TABLE users ADD COLUMN accessibility_needs "
                "JSON NOT NULL DEFAULT '[]'"
            ),
        }
        with engine.begin() as connection:
            for column_name, statement in additions.items():
                if column_name not in existing_columns:
                    connection.execute(text(statement))

    if "places" in tables:
        existing_place_columns = {
            column["name"] for column in inspect(engine).get_columns("places")
        }
        place_additions = {
            "latitude": "ALTER TABLE places ADD COLUMN latitude FLOAT",
            "longitude": "ALTER TABLE places ADD COLUMN longitude FLOAT",
        }
        with engine.begin() as connection:
            for column_name, statement in place_additions.items():
                if column_name not in existing_place_columns:
                    connection.execute(text(statement))

    if "issue_reports" in tables:
        existing_report_columns = {
            column["name"] for column in inspect(engine).get_columns("issue_reports")
        }
        if "place_id" not in existing_report_columns:
            with engine.begin() as connection:
                connection.execute(
                    text(
                        "ALTER TABLE issue_reports ADD COLUMN place_id "
                        "INTEGER REFERENCES places(id)"
                    )
                )

    Base.metadata.create_all(bind=engine)
