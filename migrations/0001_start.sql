CREATE TABLE svar (
  id TEXT PRIMARY KEY,
  nokkel TEXT NOT NULL,          -- SHA-256 av den personlege nøkkelen
  epost TEXT COLLATE NOCASE,
  kjem TEXT NOT NULL CHECK (kjem IN ('ja','nei')),
  data TEXT NOT NULL,            -- heile svaret som JSON
  oppretta TEXT NOT NULL,
  endra TEXT NOT NULL
);
CREATE UNIQUE INDEX svar_epost ON svar (epost) WHERE epost IS NOT NULL;

CREATE TABLE grense (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  ut INTEGER NOT NULL
);
