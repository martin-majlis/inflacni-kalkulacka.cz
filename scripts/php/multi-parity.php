<?php

/**
 * Generates tests/fixtures/php-parity-multi.json from the legacy www/ code
 * (Parser::parseValues + Calculator::totalTable). Run from the repository root:
 *
 *   docker run --rm -v "$PWD":/app -w /app php:cli \
 *     php scripts/php/multi-parity.php > tests/fixtures/php-parity-multi.json
 */

declare(strict_types=1);

namespace InflationCalculator;

require __DIR__ . '/../../www/ParsingException.php';
require __DIR__ . '/../../www/Parser.php';
require __DIR__ . '/../../www/Calculator.php';

$legacy = function (int $from, int $to, string $amount): string {
    $rows = array();
    for ($y = $from; $y <= $to; $y++) {
        $rows[] = $y . ';' . $amount;
    }
    return implode("\n", $rows);
};

$scenarios = array(
    array('id' => 'legacy-ac-02.2', 'target' => 2025, 'text' => $legacy(1994, 2000, '10000')),
    array('id' => 'every-year-2000-2026', 'target' => 2026, 'text' => $legacy(2000, 2026, '1000')),
    array('id' => 'every-year-target-middle', 'target' => 2010, 'text' => $legacy(2000, 2026, '1000')),
    array(
        'id' => 'gaps-decimals-negative',
        'target' => 2025,
        'text' => "2000;1000\n2001;1 200,50\n2005;-300\n2020;99.99",
    ),
    array('id' => 'duplicate-years', 'target' => 2025, 'text' => "2005;1000\n2005;500\n2000;1000\n2005;250,5"),
    array('id' => 'target-before-all', 'target' => 1995, 'text' => "2000;1000\r\n2010;2000\r\n2020;3000"),
    array(
        'id' => 'numeric-year-forms',
        'target' => 2025,
        'text' => "2000.0;1000\n02001;500\n 2002 ;250\n2 003;1000\n2004.9;300\n2005;,5\n2006;.5\n2007;5.\n2008;1000,",
    ),
    array('id' => 'target-in-forecast', 'target' => 2030, 'text' => "1993;1000\n2026;1000\n2030;1000"),
);

$parser = new Parser();
$calculator = new Calculator();
$out = array();
foreach ($scenarios as $scenario) {
    $values = $parser->parseValues($scenario['text']);
    $result = $calculator->totalTable($values, $scenario['target']);
    $rows = array();
    foreach ($result['table'] as $row) {
        $rows[] = array(
            'year' => $row[Calculator::YEAR_INPUT],
            'amount' => $row[Calculator::VALUE_INPUT],
            'k' => $row[Calculator::COEF_PURCHASE],
            'real' => $row[Calculator::VALUE_PURCHASE],
        );
    }
    $out[] = array(
        'id' => $scenario['id'],
        'text' => $scenario['text'],
        'target' => $scenario['target'],
        'nominalSum' => $result['total'][Calculator::VALUE_INPUT],
        'realSum' => $result['total'][Calculator::VALUE_PURCHASE],
        'roundedRealSum' => round($result['total'][Calculator::VALUE_PURCHASE]),
        'rows' => $rows,
    );
}
$flags = JSON_PRETTY_PRINT | JSON_PRESERVE_ZERO_FRACTION | JSON_UNESCAPED_SLASHES;
echo json_encode($out, $flags), "\n";
