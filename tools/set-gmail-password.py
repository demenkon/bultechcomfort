#!/usr/bin/env python3
"""Записывает пароль приложения Gmail в form/config.php — один раз.

Запуск из папки проекта:  python3 tools/set-gmail-password.py
Пароль вводится скрыто (символы не видны) и сохраняется только в form/config.php на этом Mac.
Этого файла нет в GitHub (.gitignore), но он попадает в архив для хостинга
(BulTechComfort-upload.zip) — поэтому архив никому не пересылайте.
"""
import getpass, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
example = os.path.join(ROOT, 'form', 'config.example.php')
target = os.path.join(ROOT, 'form', 'config.php')

print('Пароль приложения Google для bultechcomfort@gmail.com (16 букв, можно с пробелами).')
pw = getpass.getpass('Вставьте пароль и нажмите Enter (символы не отображаются): ')
pw = re.sub(r'\s+', '', pw)
if not re.fullmatch(r'[a-zA-Z]{16}', pw):
    sys.exit('Это не похоже на пароль приложения: нужно ровно 16 латинских букв. Ничего не записано.')
pw = ' '.join(pw[i:i + 4] for i in range(0, 16, 4)).lower()

text = open(example, encoding='utf-8').read()
if "'XXXX XXXX XXXX XXXX'" not in text:
    sys.exit('В config.example.php не найдено место для пароля. Ничего не записано.')
text = text.replace("'XXXX XXXX XXXX XXXX'", "'" + pw + "'", 1)
fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, 'w', encoding='utf-8') as f:
    f.write(text)
print('Готово: пароль записан в form/config.php.')
print('Теперь соберите архив:  python3 tools/build-deploy.py')
