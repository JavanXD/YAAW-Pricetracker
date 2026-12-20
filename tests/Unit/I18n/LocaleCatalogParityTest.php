<?php

declare(strict_types=1);

namespace Yaaw\Tests\Unit\I18n;

use PHPUnit\Framework\TestCase;

final class LocaleCatalogParityTest extends TestCase
{
    /** @return array<string, mixed> */
    private function load(string $lang): array
    {
        $path = dirname(__DIR__, 3) . '/locales/' . $lang . '.json';
        self::assertFileExists($path);
        $raw = file_get_contents($path);
        self::assertIsString($raw);
        /** @var array<string, mixed> $decoded */
        $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);

        return $decoded;
    }

    /**
     * @param array<string, mixed> $node
     *
     * @return list<string>
     */
    private function flattenKeys(array $node, string $prefix = ''): array
    {
        $keys = [];
        foreach ($node as $key => $value) {
            $path = $prefix === '' ? (string) $key : $prefix . '.' . $key;
            if (is_array($value)) {
                $keys = array_merge($keys, $this->flattenKeys($value, $path));
            } elseif (is_string($value)) {
                $keys[] = $path;
            }
        }

        return $keys;
    }

    /** @return list<string> */
    private function placeholders(string $value): array
    {
        preg_match_all('/\{(\w+)\}/', $value, $matches);

        return $matches[1];
    }

    public function test_de_and_en_catalogs_have_matching_keys_and_placeholders(): void
    {
        $de = $this->load('de');
        $en = $this->load('en');
        $deKeys = $this->flattenKeys($de);
        $enKeys = $this->flattenKeys($en);
        sort($deKeys);
        sort($enKeys);
        self::assertSame($deKeys, $enKeys);

        foreach ($deKeys as $key) {
            $deVal = $this->getStringAtPath($de, $key);
            $enVal = $this->getStringAtPath($en, $key);
            self::assertIsString($deVal);
            self::assertIsString($enVal);
            $phDe = $this->placeholders($deVal);
            $phEn = $this->placeholders($enVal);
            sort($phDe);
            sort($phEn);
            self::assertSame($phDe, $phEn, 'Placeholder mismatch for ' . $key);
        }
    }

    /**
     * @param array<string, mixed> $catalog
     */
    private function getStringAtPath(array $catalog, string $path): ?string
    {
        $parts = explode('.', $path);
        $cur = $catalog;
        foreach ($parts as $part) {
            if (!is_array($cur) || !array_key_exists($part, $cur)) {
                return null;
            }
            $cur = $cur[$part];
        }

        return is_string($cur) ? $cur : null;
    }
}