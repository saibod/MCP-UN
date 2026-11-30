"""Deployment configuration, checked so a silent mismatch cannot ship.

The app runs from one Dockerfile on two hosts. Hugging Face Spaces reads the
port from YAML front-matter at the top of README.md, while the container
listens on whatever $PORT says - so those two numbers agreeing is what makes
the Space serve anything at all, and nothing at runtime would tell you they
had drifted. Fly's side is here too: the settings that keep an idle machine
from billing.
"""
import re
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
README = REPO / "README.md"
DOCKERFILE = REPO / "Dockerfile"
FLY_TOML = REPO / "fly.toml"
DOCKERIGNORE = REPO / ".dockerignore"


def front_matter():
    """The YAML block Hugging Face reads. It only counts if it is the very
    first thing in the file - a heading above it and the Space falls back to
    looking for a Gradio app and fails to build."""
    text = README.read_text(encoding="utf-8")
    assert text.startswith("---\n"), "README must open with the Spaces front-matter"
    body = text[4:]
    end = body.index("\n---\n")
    return dict(
        (k.strip(), v.strip())
        for k, v in (line.split(":", 1) for line in body[:end].splitlines() if ":" in line)
    )


# ------------------------------------------------- Hugging Face Spaces

def test_the_space_is_configured_as_a_docker_space():
    fm = front_matter()
    assert fm["sdk"] == "docker", "a Docker Space is what builds this Dockerfile"
    assert fm["title"]


def test_the_declared_space_port_is_the_port_the_container_listens_on():
    declared = int(front_matter()["app_port"])
    docker = DOCKERFILE.read_text(encoding="utf-8")
    env_port = int(re.search(r"^ENV PORT=(\d+)", docker, re.M).group(1))
    expose = int(re.search(r"^EXPOSE (\d+)", docker, re.M).group(1))
    assert declared == env_port == expose, (declared, env_port, expose)


def test_the_app_takes_its_port_from_the_environment():
    """A host that injects its own $PORT must not need a Dockerfile edit."""
    main = (REPO / "main.py").read_text(encoding="utf-8")
    assert 'os.environ.get("PORT"' in main


def test_the_container_runs_as_a_non_root_user_that_owns_the_app_directory():
    """The app writes report extractions into reports_cache/ while running,
    so the user it runs as has to own that tree. Spaces also expects uid
    1000 rather than root. Ownership and USER are numeric so they hold
    whatever that user is called on the base image."""
    docker = DOCKERFILE.read_text(encoding="utf-8")
    assert "chown -R 1000:1000 /app" in docker
    assert re.search(r"^USER 1000", docker, re.M)


def test_creating_the_user_tolerates_a_base_image_that_already_has_uid_1000():
    """`useradd --uid 1000` exits non-zero with "UID 1000 is not unique" if
    the base image already has that uid, which fails the whole build. The
    guard makes it a no-op instead."""
    # Comments in this Dockerfile explain the trap by name, so the ordering
    # has to be read from the instructions alone.
    instructions = "\n".join(
        line for line in DOCKERFILE.read_text(encoding="utf-8").splitlines()
        if not line.lstrip().startswith("#")
    )
    assert "if ! id -u 1000" in instructions
    assert instructions.index("if ! id -u 1000") < instructions.index("useradd")


def test_ownership_is_set_after_the_source_is_copied():
    """chown before COPY leaves the copied tree owned by root, and the write
    fails at runtime instead of at build time."""
    docker = DOCKERFILE.read_text(encoding="utf-8")
    assert docker.index("COPY . .") < docker.index("chown -R 1000:1000 /app")


def test_the_runtime_cache_directory_exists_in_the_image():
    docker = DOCKERFILE.read_text(encoding="utf-8")
    assert "mkdir -p /app/reports_cache" in docker


def test_the_cache_the_app_reads_is_not_excluded_from_the_build():
    """reports_cache/ and reports_catalog.json are read at runtime; a stray
    .dockerignore entry would strip the verified reports out of the image."""
    ignored = [
        line.strip() for line in DOCKERIGNORE.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]
    for needed in ("reports_cache", "reports_cache/", "reports_catalog.json",
                   "static", "static/", "main.py"):
        assert needed not in ignored, f"{needed} must stay in the image"


# ------------------------------------------------- Fly.io

def test_fly_is_configured_so_an_idle_machine_does_not_bill():
    fly = FLY_TOML.read_text(encoding="utf-8")
    assert "auto_stop_machines = 'stop'" in fly
    assert "min_machines_running = 0" in fly


def test_the_readme_documents_how_to_reach_a_zero_fly_bill():
    """The invoice showed an idle machine in a second region. Scaling to zero
    alone does not remove it, so the teardown has to be written down."""
    text = README.read_text(encoding="utf-8")
    assert "fly apps destroy" in text
    assert "fly machines list" in text
    assert "fly scale count 0" in text


def test_the_readme_does_not_recommend_a_serverless_host_for_this_app():
    """The app holds presence counts in memory and writes to disk, so a
    serverless host would break both. The reasoning stays in the README so
    the decision is not quietly reversed later."""
    text = README.read_text(encoding="utf-8")
    assert "read-only" in text
    assert "presence counts fragment" in text
