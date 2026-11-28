Migration	Risk        High	Competing initial migration files	Confirm canonical baseline
0000_omniscient_azazel	High	Alternative initial schema	Compare and establish history
0000_square_pestilence	High	Duplicate migration number	Investigate Git history
0000_unique_micromax	High	Different initial schema	Compare with snapshot
0001_graceful_tag	Critical	DROP TABLE CASCADE and dropped columns	Assess data loss and
dependencies
0002_smooth_ravenous	Medium	Index creation	Check existing indexes
0003_add_customer_cancelled_status	Medium	Enum modification	Check enum state
0004_add_status_event_actor_identity	Medium	Column modification	Check column state
0005_add_job_card_status_version	Medium	Column modification	Check column state
0006_job_labour_entries	High	Creates table and constraints	Check whether table already exists
0007_email_deliveries	High	Creates tables and indexes	Check whether tables already exist