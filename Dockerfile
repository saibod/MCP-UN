FROM python:3.11-slim

# Runs on Fly.io and on Hugging Face Spaces from this one file. The only
# host-specific bit is the port, and that is read from $PORT at startup
# (main.py), so a host that injects its own port needs no change here.
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# The app writes report extractions into reports_cache/ at runtime, so the
# process needs to own it. Hugging Face Spaces expects the container to run
# as a non-root user, and uid 1000 specifically. This must come after
# COPY, or the copied tree would still be root-owned.
#
# The user is only created if uid 1000 is free: `useradd --uid 1000` fails
# outright with "UID 1000 is not unique" on a base image that already has
# one, which would break the build rather than degrade. Ownership and USER
# are given numerically for the same reason - they hold whatever that user
# happens to be called.
RUN if ! id -u 1000 >/dev/null 2>&1; then \
      useradd --create-home --uid 1000 app; \
    fi \
 && mkdir -p /app/reports_cache \
 && chown -R 1000:1000 /app
USER 1000

ENV PORT=8080
EXPOSE 8080

CMD ["python", "main.py"]
