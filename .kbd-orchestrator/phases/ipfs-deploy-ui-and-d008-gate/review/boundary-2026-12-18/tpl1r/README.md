TPL-1R — 0612433b-8601-4331-9f30-7979ad09c20c "TPL-1R reading list 2026-12-20" on installed build 18 (packaged daemon http://127.0.0.1:55376)

Attempt 1 (agent claude): stopped at session start, AGENT_AUTH_REQUIRED ("this login reached its time limit"); no files written. Environment, not product.
Attempt 2 (agent codex, OD Next 3.3.9): completed in 396 s, deliverableValid true, 26 files.

validate-manifest: [exit 0] /Volumes/T7/Projects/references/open-design/.tmp/tools-pack/runtime/mac/namespaces/knowdesign/data/projects/0612433b-8601-4331-9f30-7979ad09c20c/od-prototype.json: ok

vendor vs template MANIFEST:
manifest files: 10, mismatches: 0
MANIFEST.json identical: yes
["files","generatedAt","note"]

      20
      20

index.html / od-prototype.json:
data-od-route="DELETE /api/books/:id"
data-od-route="GET /api/books"
data-od-route="GET /api/books/:id"
data-od-route="GET /api/books/:id/edit"
data-od-route="PATCH /api/books/:id"
data-od-route="POST /api/books"
data-od-route="PUT /api/books/:id"
components:        8
{"routes":7,"components":6,"state":1,"entities":1,"tokens":"object"}
<script src="vendor/htmx.min.js"
<script src="vendor/ext/response-targets.min.js"
<script src="vendor/ext/loading-states.min.js"
<script src="vendor/ext/idiomorph-ext.min.js"
<script src="vendor/od-mock.js"
<script defer src="vendor/alpine.min.js"

Negative control (fresh non-template project b44c749d-4964-4148-b25f-b796b3dd349e): files ["index.html"]
diff -rq template vendor vs project vendor: vendor tree identical (20 files)
