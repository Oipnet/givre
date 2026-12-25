<?php

declare(strict_types=1);

use Minishlink\WebPush\VAPID;
use Symfony\Component\Dotenv\Dotenv;

require dirname(__DIR__).'/vendor/autoload.php';

new Dotenv()->bootEnv(dirname(__DIR__).'/.env');

// Clés jetables : aucune n'est écrite dans le dépôt.
$vapidKeys = VAPID::createVapidKeys();
$_SERVER['VAPID_PUBLIC_KEY'] = $_ENV['VAPID_PUBLIC_KEY'] = $vapidKeys['publicKey'];
$_SERVER['VAPID_PRIVATE_KEY'] = $_ENV['VAPID_PRIVATE_KEY'] = $vapidKeys['privateKey'];
