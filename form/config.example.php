<?php
/**
 * Образец настроек формы. На сервере:
 *   1) скопируйте этот файл в той же папке под именем config.php;
 *   2) впишите в smtp_pass пароль приложения Gmail (16 букв, пробелы можно оставить);
 *   3) проверьте: https://bultechcomfort.eu/form/send.php должен показать "configured": true.
 *
 * config.php не хранится в GitHub и не попадает в архив сборки — он есть только на сервере.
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
