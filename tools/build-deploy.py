#!/usr/bin/env python3
"""Собирает чистую копию сайта для загрузки на хостинг.

Запуск из папки проекта:  python3 tools/build-deploy.py
Результат: ../BulTechComfort-upload/ (папка) и ../BulTechComfort-upload.zip

Тестовая копия для GitHub Pages (это делает .github/workflows/pages.yml):
  python3 tools/build-deploy.py --staging /bultechcomfort --out _site
  — закрыта от Google (noindex, robots Disallow), пути страницы 404 под подпапку, без .htaccess и zip.

Что делает:
- копирует только файлы сайта (без исходников фото, заметок, brand/, .claude, .DS_Store, tools/);
- кладёт в архив form/config.php с паролем Gmail, если он создан (tools/set-gmail-password.py);
- ставит в sitemap.xml дату сборки;
- добавляет к CSS и JS версию ?v=ДАТА, чтобы после обновления браузеры брали новые файлы,
  хотя сервер просит кэшировать их на год (.htaccess).
"""
import os, re, shutil, sys, time, zipfile

import argparse
ap = argparse.ArgumentParser()
ap.add_argument('--staging', metavar='BASE', help='тестовая копия в подпапке, например /bultechcomfort')
ap.add_argument('--out', help='папка результата')
args = ap.parse_args()

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAGING = args.staging.rstrip('/') if args.staging is not None else None
OUT = os.path.abspath(args.out) if args.out else os.path.join(os.path.dirname(ROOT), 'BulTechComfort-upload')
ZIP = None if STAGING is not None else OUT + '.zip'
V = time.strftime('%Y%m%d%H%M')

TOP_FILES = ['index.html', '404.html', 'blagodarim.html', '.htaccess', 'robots.txt', 'sitemap.xml', 'favicon.ico', 'site.webmanifest']
SKIP_NAME = re.compile(r'(^\.DS_Store$|-source\.|\.md$|\.py$)', re.I)

def keep(path):
    return not SKIP_NAME.search(os.path.basename(path))

if os.path.exists(OUT):
    shutil.rmtree(OUT)
os.makedirs(OUT)

for f in TOP_FILES:
    if STAGING is not None and f == '.htaccess':
        continue
    src = os.path.join(ROOT, f)
    if not os.path.exists(src):
        sys.exit('нет файла: ' + f)
    shutil.copy2(src, os.path.join(OUT, f))

# assets — всегда; form (PHP-скрипт заявок) — только для хостинга: на GitHub Pages PHP не работает
DIRS = ['assets'] if STAGING is not None else ['assets', 'form']
# form/config.php (пароль Gmail) — только в архив для хостинга, и только если он создан
# через tools/set-gmail-password.py; в GitHub его нет (.gitignore)
FORM_CONFIG = os.path.join(ROOT, 'form', 'config.php')
for top in DIRS:
  for dp, dns, fns in os.walk(os.path.join(ROOT, top)):
    dns[:] = [d for d in dns if not d.startswith('.') and not (top == 'form' and d == 'data')]
    for fn in fns:
        src = os.path.join(dp, fn)
        if src == FORM_CONFIG:
            if "XXXX" in open(src, encoding='utf-8').read():
                continue
        elif not keep(src) and not (top == 'form' and fn == '.htaccess'):
            continue
        if fn.startswith('.') and fn != '.htaccess':
            continue
        dst = os.path.join(OUT, os.path.relpath(src, ROOT))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)

# проверяем, что все картинки, на которые ссылаются страницы и CSS, есть в сборке
missing = []
for page in ['index.html', '404.html', 'blagodarim.html', 'assets/css/wire.css']:
    text = open(os.path.join(OUT, page), encoding='utf-8').read()
    for ref in set(re.findall(r'(?:assets/|\.\./)(?:img|fonts)/[\w.\-]+', text)):
        rel = ref.replace('../', 'assets/')
        if not os.path.exists(os.path.join(OUT, rel)):
            missing.append(f'{page}: {rel}')
if missing:
    sys.exit('нет файлов:\n' + '\n'.join(missing))

# sitemap: дата последнего обновления = дата сборки
sub_file_pre = os.path.join(OUT, 'sitemap.xml')
_t = open(sub_file_pre, encoding='utf-8').read()
open(sub_file_pre, 'w', encoding='utf-8').write(re.sub(r'<lastmod>[^<]*</lastmod>', '<lastmod>' + time.strftime('%Y-%m-%d') + '</lastmod>', _t))

# версии для CSS/JS
def sub_file(rel, pairs):
    p = os.path.join(OUT, rel)
    s = open(p, encoding='utf-8').read()
    for pat, rep in pairs:
        s, n = re.subn(pat, rep, s)
        if n == 0:
            sys.exit(f'{rel}: не найдено {pat}')
    open(p, 'w', encoding='utf-8').write(s)

sub_file('index.html', [(r'assets/css/wire\.css"', f'assets/css/wire.css?v={V}"'),
                        (r'assets/js/main\.js"', f'assets/js/main.js?v={V}"')])
sub_file('404.html', [(r'/assets/css/wire\.css"', f'/assets/css/wire.css?v={V}"'),
                      (r"/assets/js/cursor\.js'", f"/assets/js/cursor.js?v={V}'")])
sub_file('blagodarim.html', [(r'assets/css/wire\.css"', f'assets/css/wire.css?v={V}"'),
                             (r"assets/js/cursor\.js'", f"assets/js/cursor.js?v={V}'")])
for js in os.listdir(os.path.join(OUT, 'assets/js')):
    p = os.path.join(OUT, 'assets/js', js)
    s = open(p, encoding='utf-8').read()
    s = re.sub(r"(['\"]\./[\w\-]+\.js)(['\"])", rf"\1?v={V}\2", s)
    open(p, 'w', encoding='utf-8').write(s)

if STAGING is not None:
    B = STAGING
    def edit(rel, fn):
        p = os.path.join(OUT, rel)
        text = fn(open(p, encoding='utf-8').read())
        open(p, 'w', encoding='utf-8').write(text)
    noindex = '<meta name="robots" content="noindex, nofollow">'
    edit('index.html', lambda s: s.replace('<meta name="viewport"', noindex + '\n  <meta name="viewport"', 1))
    edit('robots.txt', lambda s: 'User-agent: *\nDisallow: /\n')
    edit('404.html', lambda s: re.sub(r'(href|src)="/', rf'\1="{B}/', s).replace("'/assets/", f"'{B}/assets/"))
    edit('site.webmanifest', lambda s: s.replace('"/assets/', f'"{B}/assets/').replace('"start_url": "/"', f'"start_url": "{B}/"'))
    open(os.path.join(OUT, '.nojekyll'), 'w').close()
    print(f'тестовая копия ({B or "/"}): {OUT}')
    sys.exit(0)

if os.path.exists(ZIP):
    os.remove(ZIP)
with zipfile.ZipFile(ZIP, 'w', zipfile.ZIP_DEFLATED) as z:
    for dp, dns, fns in os.walk(OUT):
        for fn in sorted(fns):
            full = os.path.join(dp, fn)
            z.write(full, os.path.relpath(full, OUT))

count = sum(len(f) for _, _, f in os.walk(OUT))
size = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(OUT) for f in fs)
print(f'готово: {count} файлов, {size/1024/1024:.1f} МБ, версия {V}')
if os.path.exists(os.path.join(OUT, 'form', 'config.php')):
    print('пароль Gmail: есть (form/config.php в архиве) — архив никому не пересылайте')
else:
    print('пароль Gmail: НЕТ — формы не будут слать письма. Сначала: python3 tools/set-gmail-password.py')
print(OUT)
print(ZIP)
