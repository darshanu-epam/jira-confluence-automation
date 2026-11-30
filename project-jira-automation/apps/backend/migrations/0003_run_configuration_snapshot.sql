-- Each run records the configuration revision it used. The table report_config_snapshots
-- (created in 0001) already holds one snapshot per run and the revision reference; this adds an
-- index so the runs that used a given revision can be found.
CREATE INDEX report_config_snapshots_revision_idx
  ON report_config_snapshots (config_revision_id);
