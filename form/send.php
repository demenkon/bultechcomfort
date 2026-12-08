<?php
/**
 * BulTechComfort — приём заявок с сайта и отправка на почту через Gmail (SMTP).
 *
 * POST JSON → письмо на почту из config.php.
 * GET       → проверка: {"ok":true,"php":"…","configured":true|false} (пароль не показывается).
 *
 * Настройки (пароль приложения Gmail) — в form/config.php на сервере. Образец: config.example.php.
 */

declare(strict_types=1);

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception as MailException;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function out(int $code, array $data): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

/** не больше 6 обращений за 10 минут с одного IP (заявки и проверки почты) */
function rateLimit(): void
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0';
    $dir = __DIR__ . '/data';
    if (!((is_dir($dir) || @mkdir($dir, 0700)) && is_writable($dir))) {
        return;
    }
    $file = $dir . '/rl-' . hash('sha256', $ip . 'btc') . '.json';
    $now = time();
    $hits = is_file($file) ? (json_decode((string)@file_get_contents($file), true) ?: []) : [];
    $hits = array_values(array_filter($hits, static fn($t) => is_int($t) && $t > $now - 600));
    if (count($hits) >= 6) {
        out(429, ['ok' => false, 'error' => 'rate']);
    }
    $hits[] = $now;
    @file_put_contents($file, json_encode($hits), LOCK_EX);
}

/** PHPMailer с настройками SMTP из config.php */
function makeMailer(array $config): PHPMailer
{
    require_once __DIR__ . '/lib/Exception.php';
    require_once __DIR__ . '/lib/PHPMailer.php';
    require_once __DIR__ . '/lib/SMTP.php';
    $mail = new PHPMailer(true);
    $mail->isSMTP();
    $mail->Host = $config['smtp_host'] ?? 'smtp.gmail.com';
    $mail->Port = (int)($config['smtp_port'] ?? 465);
    $secure = $config['smtp_secure'] ?? ($mail->Port === 587 ? 'tls' : 'ssl');
    if ($secure === 'tls') {
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
    } elseif ($secure === 'ssl') {
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
    } else {
        $mail->SMTPSecure = '';
        $mail->SMTPAutoTLS = false; // только для локальной проверки
    }
    $mail->SMTPAuth = true;
    $mail->Username = $config['smtp_user'];
    $mail->Password = str_replace(' ', '', (string)$config['smtp_pass']);
    $mail->Timeout  = 15;
    $mail->CharSet  = PHPMailer::CHARSET_UTF8;
    return $mail;
}

$configFile = __DIR__ . '/config.php';
$config = is_file($configFile) ? require $configFile : null;
$configured = is_array($config) && !empty($config['smtp_pass']) && strpos((string)$config['smtp_pass'], 'XXXX') === false;

// ---------- CORS: только наши адреса ----------
$allowed = $configured && !empty($config['allowed_origins']) ? $config['allowed_origins'] : [
    'https://bultechcomfort.eu',
    'https://www.bultechcomfort.eu',
    'https://demenkon.github.io',
];
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    if (!in_array($origin, $allowed, true)) {
        out(403, ['ok' => false, 'error' => 'origin']);
    }
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Accept');
    header('Access-Control-Max-Age: 86400');
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if ($method === 'GET') {
    $status = ['ok' => true, 'php' => PHP_VERSION, 'configured' => $configured];
    // /form/send.php?check=smtp — входит в Gmail и сразу выходит, письмо не отправляется
    if ($configured && ($_GET['check'] ?? '') === 'smtp') {
        rateLimit();
        $mail = makeMailer($config);
        try {
            $mail->smtpConnect();
            $mail->smtpClose();
            $status['smtp'] = 'ok';
        } catch (MailException $e) {
            $info = strtolower($mail->ErrorInfo . ' ' . $e->getMessage());
            $status['smtp'] = strpos($info, 'authenticate') !== false ? 'wrong_password'
                : (strpos($info, 'connect') !== false ? 'no_connection' : 'error');
            error_log('BulTechComfort form check: ' . $mail->ErrorInfo);
        }
    }
    out(200, $status);
}
if ($method !== 'POST') {
    out(405, ['ok' => false, 'error' => 'method']);
}
if (!$configured) {
    out(503, ['ok' => false, 'error' => 'not_configured']);
}

// ---------- данные ----------
$raw = file_get_contents('php://input', false, null, 0, 20000);
$in = json_decode((string)$raw, true);
if (!is_array($in)) {
    $in = $_POST; // на всякий случай: обычная отправка формы
}

$clean = static function ($v, int $max): string {
    $v = is_scalar($v) ? (string)$v : '';
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? '';
    $v = trim($v);
    return function_exists('mb_substr') ? mb_substr($v, 0, $max, 'UTF-8') : substr($v, 0, $max * 2);
};

// ловушка для ботов: скрытое поле должно быть пустым
if ($clean($in['website'] ?? '', 200) !== '') {
    out(200, ['ok' => true]);
}

$phone   = $clean($in['phone'] ?? '', 40);
$name    = $clean($in['name'] ?? '', 80);
$need    = $clean($in['need'] ?? '', 80);
$comment = $clean($in['comment'] ?? '', 2000);
$details = $clean($in['text'] ?? '', 6000);
$source  = $clean($in['source'] ?? '', 40);
$subject = $clean($in['subject'] ?? 'Нова заявка от сайта', 120);

$digits = preg_replace('/[\s\-().]/', '', $phone) ?? '';
if (!preg_match('/^(?:\+?359|0)?8[789]\d{7}$|^(?:\+?359|0)[2-9]\d{6,8}$/', $digits)) {
    out(422, ['ok' => false, 'error' => 'phone']);
}

// ---------- не больше 6 заявок за 10 минут с одного IP ----------
rateLimit();

// ---------- письмо ----------

$labels = ['calc' => 'Подбор на климатик', 'cta' => 'Банер „Искате климатик?“', 'kontakti' => 'Контакти (долу на сайта)',
    'uslugi-montazh' => 'Контакти — от „Монтаж“', 'uslugi-profilaktika' => 'Контакти — от „Профилактика“',
    'uslugi-serviz' => 'Контакти — от „Сервиз и ремонт“', 'uslugi-ogled' => 'Контакти — от „Оглед“'];
$sourceLabel = $labels[$source] ?? ($source !== '' ? 'Контакти — ' . $source : '—');

$h = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
$rows = [
    'Име'      => $name !== '' ? $name : '—',
    'Телефон'  => $phone,
    'Услуга'   => $need !== '' ? $need : '—',
    'Коментар' => $comment !== '' ? $comment : '—',
    'Форма'    => $sourceLabel,
];
$tel = 'tel:' . preg_replace('/[^\d+]/', '', $phone);
$html = '<div style="font:15px/1.5 Arial,sans-serif;color:#0f2b47">'
      . '<h2 style="margin:0 0 12px;font-size:18px">' . $h($subject) . '</h2>'
      . '<table cellpadding="8" cellspacing="0" style="border-collapse:collapse;border:1px solid #dfe6ec">';
foreach ($rows as $k => $v) {
    $cell = $k === 'Телефон' ? '<a href="' . $h($tel) . '" style="color:#0b7fa8;font-weight:bold">' . $h($v) . '</a>' : nl2br($h($v));
    $html .= '<tr><td style="border:1px solid #dfe6ec;background:#f4f7f9;font-weight:bold">' . $h($k) . '</td><td style="border:1px solid #dfe6ec">' . $cell . '</td></tr>';
}
$html .= '</table>';
if ($details !== '') {
    $html .= '<p style="margin:16px 0 4px;font-weight:bold">Заявка (подробно)</p><pre style="font:14px/1.5 Arial,sans-serif;white-space:pre-wrap;margin:0">' . $h($details) . '</pre>';
}
$html .= '</div>';

$text = $subject . "\n\n";
foreach ($rows as $k => $v) {
    $text .= $k . ': ' . $v . "\n";
}
if ($details !== '') {
    $text .= "\n" . $details . "\n";
}

$mail = makeMailer($config);
try {
    $mail->setFrom($config['smtp_user'], $config['from_name'] ?? 'Сайт BulTechComfort');
    $mail->addAddress($config['to'] ?? $config['smtp_user']);
    $mail->Subject = $subject . ' — ' . $phone;
    $mail->isHTML(true);
    $mail->Body    = $html;
    $mail->AltBody = $text;
    $mail->send();
} catch (MailException $e) {
    error_log('BulTechComfort form: ' . $mail->ErrorInfo);
    out(502, ['ok' => false, 'error' => 'mail']);
}

out(200, ['ok' => true]);
