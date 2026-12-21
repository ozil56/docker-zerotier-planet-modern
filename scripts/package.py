"""Package the public runtime only, before starting any test containers."""
import pathlib, subprocess, hashlib, tarfile, shutil, os

root = pathlib.Path(__file__).resolve().parents[1]
os.chdir(root)
version = '2026.12.21'
image = 'planet-modern-ui:' + version + '-amd64'
out = root / '.cache' / ('planet-modern-' + version + '-linux-amd64')
out.mkdir(parents=True, exist_ok=False)
def docker(*args):
    return subprocess.check_output(['docker', *args], text=True).strip()
for relative in ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'THIRD_PARTY_NOTICES.zh-CN.md',
                 'README.md', 'README.zh-CN.md', 'README.es.md', 'README.fr.md', 'README.ja.md', 'README.de.md',
                 'CHANGELOG.md', 'CHANGELOG.zh-CN.md', 'scripts/prepare.sh', 'scripts/backup.sh',
                 'tests/integration.py', 'tests/scope.cjs', 'sources.lock.json']:
    target = out / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(relative, target)
for folder in ['docs', 'licenses']:
    shutil.copytree(folder, out / folder)
shutil.copyfile('docs/PREBUILT.md', out / 'START-HERE.md')
compose = pathlib.Path('compose.yaml').read_text()
compose = compose.split('  build:')[0] + '  pull_policy: never\nservices:\n' + compose.split('\nservices:\n')[1]
compose = compose.replace('    volumes:\n', '    volumes:\n      - ./core/zerotier-one:/usr/local/bin/zerotier-one:ro\n')
for name, content in [('compose.yaml', compose), ('.env.example', pathlib.Path('.env.example').read_text())]:
    (out / name).write_text(content.replace('zerotier-planet-modern:' + version, image))
(out / 'runtime.id').write_text(docker('image', 'inspect', '-f', '{{.Id}}', image) + '\n')
subprocess.run(['docker', 'save', '-o', str(out / 'runtime.tar'), image], check=True)
subprocess.run(['gzip', '-1', str(out / 'runtime.tar')], check=True)
with (out / 'runtime.tar.gz').open('rb') as src:
    digest = hashlib.file_digest(src, 'sha256').hexdigest()
(out / 'runtime.sha256').write_text(digest + '  runtime.tar.gz\n')
with tarfile.open(out.with_suffix(out.suffix + '.tar.gz'), 'w:gz', compresslevel=1) as tar:
    tar.add(out, arcname=out.name)
