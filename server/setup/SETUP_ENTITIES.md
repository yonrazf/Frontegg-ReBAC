Setting Up the Hierarchical ReBAC Model via API
Your schema defines three entity types (user, folder, document) with hierarchical permission inheritance — documents inherit read access from their parent folder. Here's the full API call sequence.

All endpoints are under your region's base URL (e.g., https://api.frontegg.com/entitlements/ for EU). Every call requires a Bearer token via environment authentication.

Step 1 — Create Entity Types
Create the three entity types: user, folder, document.

# Create "user" entity type

curl -X POST https://api.frontegg.com/entitlements/resources/entity-types/v1 \
 -H "Authorization: Bearer $TOKEN" \
 -H "Content-Type: application/json" \
 -d '{"key": "user", "description": "Application user"}'

# Create "folder" entity type

curl -X POST https://api.frontegg.com/entitlements/resources/entity-types/v1 \
 -H "Authorization: Bearer $TOKEN" \
 -H "Content-Type: application/json" \
 -d '{"key": "folder", "description": "A folder that can contain documents"}'

# Create "document" entity type

curl -X POST https://api.frontegg.com/entitlements/resources/entity-types/v1 \
 -H "Authorization: Bearer $TOKEN" \
 -H "Content-Type: application/json" \
 -d '{"key": "document", "description": "A document within a folder"}'
Step 2 — Create Relations
This maps the relation lines from your schema.

On folder — reader relation (subject = user):

curl -X POST https://api.frontegg.com/entitlements/resources/entity-types/v1/folder/relations \
 -H "Authorization: Bearer $TOKEN" \
 -H "Content-Type: application/json" \
 -d '{
"relationships" [
"key": "reader",
"subjectEntityKeys": ["user"]
]
}'
On document — reader relation (subject = user) and parent relation (subject = folder):

# document.reader -> user

curl -X POST https://api.frontegg.com/entitlements/resources/entity-types/v1/document/relations \
 -H "Authorization: Bearer $TOKEN" \
 -H "Content-Type: application/json" \
 -d '{
"relationships": [
"key": "reader",
"subjectEntityKeys": ["user"]
]
}'

# document.parent -> folder (this is the hierarchical link)

curl -X POST https://api.frontegg.com/entitlements/resources/entity-types/v1/document/relations \
 -H "Authorization: Bearer $TOKEN" \
 -H "Content-Type: application/json" \
 -d '{
"relationships": [
"key": "parent",
"subjectEntityKeys": ["folder"]
]
}'
Step 3 — Create Actions (with Hierarchical Inheritance)
This maps the permission lines from your schema.

On folder — read_folder = reader:

curl -X POST https://api.frontegg.com/entitlements/resources/entity-types/v1/folder/actions \
 -H "Authorization: Bearer $TOKEN" \
 -H "Content-Type: application/json" \
 -d '{
"actions": [
"key": "read_folder",
"relationKeys": ["reader"]
]
}'
On document — read_doc = parent->read_folder + reader (the hierarchical part):

curl -X POST https://api.frontegg.com/entitlements/resources/entity-types/v1/document/actions \
 -H "Authorization: Bearer $TOKEN" \
 -H "Content-Type: application/json" \
 -d '{
"actions": [
"key": "read_doc",
"relationKeys": [
"reader",
{"fromRelation": "parent", "toAction": "read_folder"}
]
]
}'
The {"fromRelation": "parent", "toAction": "read_folder"} is the key piece — it tells the authorization engine: "if the user can perform read_folder on the document's parent folder, they can also read_doc on the document."
