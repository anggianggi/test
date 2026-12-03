import json, subprocess, pathlib, zipfile
import openpyxl

base = pathlib.Path(__file__).parent
manifest = json.loads((base / 'manifest.json').read_text())
tools = pathlib.Path('/home/deb/.codex/plugins/cache/openai-primary-runtime/spreadsheets/26.1130.11929/skills/spreadsheets/container_tools')
for spec in manifest['exported']:
    path = base / spec['file']
    roles = sum((['--print-support', s['sheet']] for s in spec['sheets']), [])
    for command in [
        ['set_default_font.py', str(path), '--middle', *roles],
        ['check_style.py', str(path), '--middle', *roles],
        ['check_formulas.py', str(path)],
    ]:
        result = subprocess.run(['/home/deb/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3', str(tools / command[0]), *command[1:]], capture_output=True, text=True)
        print(spec['file'], command[0], result.returncode, result.stdout[-1000:], result.stderr[-300:])
        assert result.returncode == 0
    w = openpyxl.load_workbook(path, data_only=True)
    for s in spec['sheets']:
        sheet = w[s['sheet']]
        assert list(next(sheet.values)) == s['headers']
        assert sheet.max_row - 1 == s['count']
    print('VERIFIED', spec['file'])

def data(filename):
    return list(openpyxl.load_workbook(base / filename, data_only=True).worksheets[0].values)[1:]
programs = data('03_program_studi.xlsx')
assert len({r[1] for r in programs}) == len(programs)
classes = data('05_kelas.xlsx')
assert len({(r[0],r[1]) for r in classes}) == len(classes)
assert all(r[0] in {p[1] for p in programs} for r in classes)
lecturers = data('04_dosen.xlsx')
assert len({r[0] for r in lecturers}) == len(lecturers)
source = {r['source_row']:r['values'] for r in json.loads((base / 'source.json').read_text())}
ref = openpyxl.load_workbook(base / '08_jadwal_dan_pemetaan_REFERENSI.xlsx',data_only=True)
rows = list(ref['Jadwal'].values)[1:]
assert len(rows) == 607
assert all(r[1] in {l[0] for l in lecturers} for r in rows)
for row in rows:
    assert row[8] == source[row[0]][5]
    assert row[9] == source[row[0]][6]
    assert row[12] == source[row[0]][8]
    assert row[13] == source[row[0]][10]
number = lambda v: float(str(v).replace(',','.'))
assert sum(number(r[8]) for r in rows) == sum(number(r[5]) for n,r in source.items() if n<=609 and r[4])
assert len(list(ref['Sumber'].values))-1 == len(source)
for row in list(ref['Sumber'].values)[1:]:
    assert list(row[1:]) == source[row[0]]
with zipfile.ZipFile(base/'paket_import_ganjil_2024_2025.zip','w',zipfile.ZIP_DEFLATED) as z:
    for spec in manifest['exported']:
        z.write(base/spec['file'],spec['file'])
    z.write(base/'PANDUAN_IMPORT.txt','PANDUAN_IMPORT.txt')
print('ALL CHECKS PASSED. ZIP created.')
