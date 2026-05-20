-- Enable PostGIS on the zone database. Runs once on first container boot.
CREATE EXTENSION IF NOT EXISTS postgis;
