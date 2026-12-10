<?php

declare(strict_types=1);

namespace GoodDeal\Tests;

use DeltaQa\Vision\Size;
use DeltaQa\Vision\Vision;
use DeltaQa\Vision\VisionSettings;
use Facebook\WebDriver\Chrome\ChromeDriver;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The four journeys of the store with Delta-QA Vision: a picture of the page at each step, two sizes.
 * They run only when DELTAQA_API_KEY is set; without it they are skipped.
 */
final class JourneysVisionTest extends TestCase
{
    private ?ChromeDriver $driver = null;

    protected function setUp(): void
    {
        if ((string) getenv('DELTAQA_API_KEY') === '') {
            self::markTestSkipped('Vision tests are off: set DELTAQA_API_KEY=dqa_… to run them '
                . '(and DELTAQA_SERVER_URL for a server other than the SaaS).');
        }
        $this->driver = Browser::start();
    }

    protected function tearDown(): void
    {
        $this->driver?->quit();
    }

    /** @return array<string, array{string, string, string}> */
    public static function journeys(): array
    {
        $cases = [];
        foreach (Journeys::ALL as $id => [$method, $name]) {
            $cases[$id] = [$method, $id, $name];
        }
        return $cases;
    }

    #[DataProvider('journeys')]
    public function testJourneyWithVision(string $method, string $id, string $name): void
    {
        $vision = Vision::open($this->driver, new VisionSettings(...[
            // Each demo has tests of its own in Delta-QA: the demo is in the id and the name of each test.
            'id' => 'php-selenium/' . $id,
            'name' => $name . ' (php-selenium)',
            'app' => 'GoodDeal playground',
            // Each page is taken twice: on a laptop screen and on a phone.
            'sizes' => [new Size(1280, 800), new Size(390, 844)],
            // The commit, the tag and the branches.
            ...Run::read(),
        ]));
        // Each check is sent to Delta-QA as the test goes: nothing closes the Vision test, and the test does not wait
        // for Delta-QA's result. `npx @delta-qa/vision wait --commit <sha>` reads it once every test has run.
        (new Journeys($this->driver, Browser::baseUrl()))->$method($vision);
    }
}
