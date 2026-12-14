<?php

/**
 * Legacy golden generator (IKA-47): records what the REAL legacy PHP site (www/index.php) computes
 * for every query string listed in scripts/legacy-urls.list and writes tests/fixtures/legacy-urls.json.
 *
 * Run from the repository root (PHP 8.3+; the committed fixture was generated with docker php:cli):
 *
 *   docker run --rm -v "$PWD":/w -w /w php:cli php scripts/legacy-golden.php > tests/fixtures/legacy-urls.json
 *
 * Deterministic: the legacy code reads the current year (date('Y')); the child process pins
 * YEAR_CURRENT to FIXED_YEAR (2026, so the default year is 2025 = last final year of data version V0).
 * Nothing else depends on the run date, so repeated runs give an identical output.
 *
 * How: www/index.php is not re-implemented. For each query a child process of this very script
 * (`--render`) sets $_GET exactly like the web server (parse_str), includes www/index.php and prints
 * the body and the HTTP status. The parent runs three renders per query (as sent, format=json
 * for the parsed inputs and errors, format=html for the rendered "Nakup" sentences) and extracts
 * the numbers from them.
 *
 * Input list: tab separated `query<TAB>expectedMode<TAB>expectedCanonicalQuery<TAB>note`, lines
 * starting with `#` are comments. expectedMode and expectedCanonicalQuery are derived BY HAND
 * from docs/use-cases.md 4.5 and 6.2 (`-` = null: no canonical URL, the URL shows an error); this
 * script only copies them. expectedMain = whole-CZK "Nakup" (single: the amount in the target year;
 * multi: the total) according to expectedMode, or null when the legacy site reports errors.
 */

// phpcs:disable PSR1.Files.SideEffects
const FIXED_YEAR = 2026;
const LIST_FILE = __DIR__ . '/legacy-urls.list';
const WWW_DIR = __DIR__ . '/../www';

/**
 * Child: renders www/index.php for one query and prints {body, status, fatal} as JSON.
 */
function renderChild(string $query, ?string $format): void
{
    // the page itself defines YEAR_CURRENT from date('Y'); the first definition wins
    define('YEAR_CURRENT', FIXED_YEAR);
    error_reporting(0);
    ini_set('display_errors', '0');
    chdir(WWW_DIR);
    parse_str($query, $_GET);
    if ($format !== null) {
        $_GET['format'] = $format;
    }
    $_SERVER['HTTP_HOST'] = 'inflacni-kalkulacka.cz';
    ob_start();
    register_shutdown_function(function (): void {
        $error = error_get_last();
        $fatal = $error !== null && in_array($error['type'], [E_ERROR, E_CORE_ERROR, E_COMPILE_ERROR], true);
        $body = (string) ob_get_clean();
        $status = http_response_code();
        echo json_encode([
            'body' => $body,
            'status' => $status === false ? 200 : $status,
            'fatal' => $fatal,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    });
    require 'index.php';
}

/**
 * Parent: runs one child render and decodes its envelope.
 */
function render(string $query, ?string $format): array
{
    $cmd = [PHP_BINARY, __FILE__, '--render', $query];
    if ($format !== null) {
        $cmd[] = $format;
    }
    $proc = proc_open($cmd, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
    $out = stream_get_contents($pipes[1]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    proc_close($proc);

    return json_decode($out, true, 512, JSON_THROW_ON_ERROR);
}

function toInt(string $php): int
{
    // PHP renders round() floats as "2145", "-2145", "1.0E+15"; "+ 0" turns -0 into 0
    return (int) ((float) $php + 0);
}

/**
 * Extracts the tab, the errors and the two main sentences from the rendered page.
 */
function scrape(string $html): array
{
    $tab = preg_match('/class="nav-link active"\s+id="multi-tab"/', $html) === 1 ? 'multi' : 'single';
    preg_match_all('#<div class="alert alert-danger" role="alert">(.*?)</div>#su', $html, $alerts);

    $num = '(-?[0-9.E+-]+)';
    $buy = "Za <strong>$num&nbsp;Kč</strong> v roce <strong>(\\d+)</strong> se dalo nakoupit stejně jako za "
        . "<strong>$num&nbsp;Kč</strong> v ";
    $save = "<strong>$num&nbsp;Kč</strong> z roku <strong>(\\d+)</strong> uložených";
    $res = ['tab' => $tab, 'errors' => $alerts[1], 'single' => null, 'multi' => null];
    if (preg_match("#$buy" . 'roce <strong>(\d+)</strong>#u', $html, $m) === 1) {
        preg_match("#$save#u", $html, $s);
        $res['single'] = [
            'target' => (int) $m[2],
            'nominal' => toInt($m[3]),
            'purchase' => toInt($m[1]),
            'saving' => toInt($s[1]),
        ];
    }
    if (preg_match("#$buy" . 'uvedených letech#u', $html, $m) === 1) {
        preg_match_all("#$save#u", $html, $s);
        $res['multi'] = [
            'target' => (int) $m[2],
            'nominal' => toInt($m[3]),
            'purchase' => toInt($m[1]),
            'saving' => toInt(end($s[1])),
        ];
    }

    return $res;
}

function entry(string $query, string $mode, string $canonical, string $note): array
{
    $orig = render($query, null);
    $jsonBody = render($query, 'json')['body'];
    // a fatal error (TypeError on an array parameter) leaves no body at all
    $json = $jsonBody === '' ? ['input' => ['year' => null, 'value' => null, 'values' => null]]
        : json_decode($jsonBody, true, 512, JSON_THROW_ON_ERROR);
    $html = scrape(render($query, 'html')['body']);

    $response = 'html';
    if ($orig['fatal']) {
        $response = 'fatal';
    } elseif ($orig['status'] === 301) {
        $response = 'redirect';
    } elseif (str_starts_with($orig['body'], '{')) {
        $response = 'json';
    }

    $errors = $html['errors'];
    $main = $mode === 'multi' ? $html['multi'] : $html['single'];
    $mainValue = ($main === null || $errors !== []) ? null : $main['purchase'];

    return [
        'query' => $query,
        'expectedMode' => $mode,
        'expectedCanonicalQuery' => $canonical === '-' ? null : $canonical,
        'expectedMain' => $mainValue,
        'note' => $note,
        'php' => [
            'tab' => $html['tab'],
            'status' => $orig['fatal'] ? 500 : $orig['status'],
            'response' => $response,
            'errors' => $errors,
            'year' => $json['input']['year'] === null ? null : (int) $json['input']['year'],
            'target' => ($html['single'] ?? $html['multi'])['target'] ?? null,
            'value' => $json['input']['value'],
            'values' => $json['input']['values'],
            'single' => $html['single'],
            'multi' => $html['multi'],
        ],
    ];
}

function generate(): void
{
    $entries = [];
    foreach (file(LIST_FILE, FILE_IGNORE_NEW_LINES) as $line) {
        if ($line === '' || $line[0] === '#') {
            continue;
        }
        [$query, $mode, $canonical, $note] = explode("\t", $line);
        $entries[] = entry($query, $mode, $canonical, $note);
    }
    echo json_encode($entries, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
}

if (($argv[1] ?? '') === '--render') {
    renderChild($argv[2], $argv[3] ?? null);
} else {
    generate();
}
