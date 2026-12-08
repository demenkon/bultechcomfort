<?php
/**
 * Образец настроек формы. Рабочий файл config.php создаётся так:
 *   python3 tools/set-gmail-password.py   (пароль приложения Gmail, ввод скрытый)
 * или вручную: скопируйте этот файл под именем config.php и впишите пароль в smtp_pass.
 * Проверка после загрузки: https://bultechcomfort.eu/form/send.php?check=smtp → "smtp":"ok".
 *
 * config.php не хранится в GitHub (.gitignore); в архив для хостинга он попадает, если создан.
 */
return [
    // почта, через которую отправляются письма (вход в Gmail)
    'smtp_user' => 'bultechcomfort@gmail.com',
    // пароль приложения Google: myaccount.google.com/apppasswords
    'smtp_pass' => 'XXXX XXXX XXXX XXXX',
    'smtp_host' => 'smtp.gmail.com',
    'smtp_port' => 465,

    // куда приходят заявки
    'to'        => 'bultechcomfort@gmail.com',
    'from_name' => 'Сайт BulTechComfort',

    // с каких адресов сайта принимаем заявки
    'allowed_origins' => [
        'https://bultechcomfort.eu',
        'https://www.bultechcomfort.eu',
        'https://demenkon.github.io',
    ],
];
