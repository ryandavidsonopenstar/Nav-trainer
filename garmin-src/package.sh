# Builds the Connect IQ Store package. Every store update must be signed with the same key, so the key
# is kept outside this public repo and mounted read-only:
#   docker run --rm -v "$PWD/garmin-src:/app" -v /path/to/key-folder:/key:ro -w /app \
#     --entrypoint bash ghcr.io/matco/connectiq-tester:latest package.sh
[ -f /key/developer_key.der ] || { echo "No signing key at /key/developer_key.der"; exit 1; }
mkdir -p out
monkeyc -e -r -w -f monkey.jungle -o out/kontour.iq -y /key/developer_key.der
