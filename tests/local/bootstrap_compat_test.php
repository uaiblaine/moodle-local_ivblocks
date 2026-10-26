<?php
// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

namespace local_ivblocks\local;

/**
 * Guards the plugin's markup against class names that exist on only one of Bootstrap 4 and 5.
 *
 * Moodle 4.5 ships Bootstrap 4 and 5.0+ ship Bootstrap 5. 4.5's forward bridge maps only a few
 * Bootstrap 5 names, so any other resolves to nothing there; Bootstrap 4 names resolve on 5.x only
 * through a deprecated layer that 6.0 removes. No lint reads a class name out of a template, a class
 * or a JS module, so this test does. The plugin uses names common to both, and its own classes for
 * anything else; the vendored Tiptap bundles name no Bootstrap class and are not scanned.
 *
 * Metadata stays in docblocks because the plugin still supports Moodle 4.5, whose moodle-cs cannot
 * read attributes.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @coversNothing
 */
final class bootstrap_compat_test extends \basic_testcase {
    /**
     * Class names that exist on only one of the two Bootstrap versions, each with why.
     *
     * @return array Regex => the reason it is refused.
     */
    private function refused_names(): array {
        return [
            '/(?<![\w-])visually-hidden(-focusable)?(?![\w-])/' => 'Bootstrap 5 only',
            '/(?<![\w-])form-select(-sm|-lg)?(?![\w-])/' => 'Bootstrap 5 only',
            '/(?<![\w-])(row-|column-)?gap-[0-5](?![\w-])/' => 'Bootstrap 5 only',
            '/(?<![\w-])fw-(bold|bolder|medium|normal|semibold|light|lighter)(?![\w-])/' => 'Bootstrap 5 only',
            '/(?<![\w-])fs-[1-6](?![\w-])/' => 'Bootstrap 5 only',
            '/(?<![\w-])text-bg-[a-z]+(?![\w-])/' => 'Bootstrap 5 only',
            '/(?<![\w-])d-grid(?![\w-])/' => 'Bootstrap 5 only',
            '/(?<![\w-])ratio(-[0-9x]+)?(?![\w-])/' => 'Bootstrap 5 only',
            '/(?<![\w-])text-body-(secondary|tertiary|emphasis)(?![\w-])/' => 'Bootstrap 5 only',
            '/(?<![\w-])sr-only(-focusable)?(?![\w-])/' => 'Bootstrap 4 only',
            '/(?<![\w-])m[lr](-(sm|md|lg|xl))?-([0-5]|auto)(?![\w-])/' => 'Bootstrap 4 only',
            '/(?<![\w-])p[lr](-(sm|md|lg|xl))?-[0-5](?![\w-])/' => 'Bootstrap 4 only',
            '/(?<![\w-])text(-(sm|md|lg|xl))?-(left|right)(?![\w-])/' => 'Bootstrap 4 only',
            '/(?<![\w-])font-weight-[a-z]+(?![\w-])/' => 'Bootstrap 4 only',
            '/(?<![\w-])embed-responsive(-[0-9a-z]+)?(?![\w-])/' => 'Bootstrap 4 only',
            '/(?<![\w-])badge-(primary|secondary|success|danger|warning|info|light|dark|pill)(?![\w-])/' => 'Bootstrap 4 only',
        ];
    }

    /**
     * Every shipped file that can put a class name in front of a user: templates, classes and the
     * plugin's own JavaScript.
     *
     * @return string[] Absolute paths.
     */
    private function markup_files(): array {
        $root = dirname(__DIR__, 2);
        $files = array_merge(
            glob($root . '/templates/*.mustache') ?: [],
            glob($root . '/amd/src/*.js') ?: [],
            glob($root . '/amd/src/editor/*.js') ?: [],
            glob($root . '/*.php') ?: []
        );
        $iterator = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root . '/classes'));
        foreach ($iterator as $file) {
            if ($file->isFile() && $file->getExtension() === 'php') {
                $files[] = $file->getPathname();
            }
        }
        return $files;
    }

    /**
     * No markup file uses a class name that exists on only one Bootstrap version.
     */
    public function test_no_single_version_class_names(): void {
        $files = $this->markup_files();
        $this->assertGreaterThan(5, count($files), 'The scan found the plugin files.');
        $found = [];
        foreach ($files as $path) {
            $content = file_get_contents($path);
            foreach ($this->refused_names() as $regex => $reason) {
                if (preg_match_all($regex, $content, $matches)) {
                    foreach (array_unique($matches[0]) as $name) {
                        $found[] = basename($path) . ": {$name} ({$reason})";
                    }
                }
            }
        }
        $this->assertSame([], $found);
    }

    /**
     * The scan sees a refused name when one is present, so a clean result means something.
     */
    public function test_the_scan_detects_a_refused_name(): void {
        $hits = 0;
        foreach ($this->refused_names() as $regex => $reason) {
            $hits += preg_match($regex, '<p class="fw-bold">') + preg_match($regex, '<p class="font-weight-bold">');
        }
        $this->assertSame(2, $hits);
    }
}
