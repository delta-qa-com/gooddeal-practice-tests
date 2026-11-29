<?php

declare(strict_types=1);

namespace GoodDeal\Tests;

use Facebook\WebDriver\Chrome\ChromeDriver;
use Facebook\WebDriver\Chrome\ChromeOptions;
use Facebook\WebDriver\Remote\DesiredCapabilities;

/** A fresh headless Chrome per test: the cart lives in the browser tab, so each test starts with an empty one. */
final class Browser
{
    /** The store; PLAYGROUND_URL points the tests at another copy. Ends with a slash, so that "cart" stays in the store. */
    public static function baseUrl(): string
    {
        return rtrim(getenv('PLAYGROUND_URL') ?: 'https://delta-qa.com/playground/', '/') . '/';
    }

    /** WEBDRIVER_CHROME_DRIVER names the ChromeDriver, of the same version as the Chrome installed. */
    public static function start(): ChromeDriver
    {
        // Vision takes pages at a device pixel ratio of 1, even on a high-density screen.
        $arguments = ['--window-size=1280,800', '--force-device-scale-factor=1'];
        if (getenv('HEADED') !== '1') {
            $arguments[] = '--headless=new';
        }
        $capabilities = DesiredCapabilities::chrome();
        $capabilities->setCapability(ChromeOptions::CAPABILITY, (new ChromeOptions())->addArguments($arguments));
        return ChromeDriver::start($capabilities);
    }
}
