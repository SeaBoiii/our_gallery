-- Booth prints: guests upload finished prints (strip, four-frame grid, Polaroid, Wide Polaroid)
-- made in the photo booth. These columns record which template made each print, so the
-- gallery and live wall can show it as the print itself and moderators can see what it is.
-- Additive only: existing photos keep NULL print columns and are treated as legacy photos.
ALTER TABLE media ADD COLUMN print_layout TEXT CHECK (print_layout IS NULL OR print_layout IN ('strip', 'grid', 'single', 'wide'));
ALTER TABLE media ADD COLUMN print_frame TEXT;
ALTER TABLE media ADD COLUMN print_template_version INTEGER;
ALTER TABLE media ADD COLUMN print_serial TEXT;

CREATE INDEX IF NOT EXISTS media_print_serial ON media(print_serial) WHERE print_serial IS NOT NULL;

-- Prints-only enforcement starts OFF. The release operator turns it on in /admin settings
-- after the new frontend is live and older upload authorisations (30 minutes) have drained.
INSERT INTO settings(key, value, updated_at) VALUES ('print_only_uploads', 'false', datetime('now'))
ON CONFLICT(key) DO NOTHING;
