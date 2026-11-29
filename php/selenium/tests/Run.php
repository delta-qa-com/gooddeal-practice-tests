<?php

declare(strict_types=1);

namespace GoodDeal\Tests;

/**
 * Which run of the code the Vision tests test: the commit, its tag, the branch and the base branch.
 *
 * The SDK guesses none of them. In GitHub Actions and GitLab CI they are read in the CI's variables; on a
 * workstation, in git: the commit checked out, its tag, the current branch, and no base branch.
 */
final class Run
{
    /** @return array{commit: string, tag: ?string, branch: ?string, baseBranch: ?string} the named arguments of VisionSettings */
    public static function read(): array
    {
        if (self::variable('GITHUB_ACTIONS') !== null) {
            $refType = self::variable('GITHUB_REF_TYPE');
            $refName = self::variable('GITHUB_REF_NAME');
            return [
                'commit' => self::required('GITHUB_SHA'),
                'tag' => $refType === 'tag' ? $refName : null,
                'branch' => self::variable('GITHUB_HEAD_REF') ?? ($refType === 'branch' ? $refName : null),
                'baseBranch' => self::variable('GITHUB_BASE_REF'),
            ];
        }
        if (self::variable('GITLAB_CI') !== null) {
            return [
                'commit' => self::required('CI_COMMIT_SHA'),
                'tag' => self::variable('CI_COMMIT_TAG'),
                'branch' => self::variable('CI_MERGE_REQUEST_SOURCE_BRANCH_NAME') ?? self::variable('CI_COMMIT_BRANCH'),
                'baseBranch' => self::variable('CI_MERGE_REQUEST_TARGET_BRANCH_NAME'),
            ];
        }
        $commit = self::git('rev-parse', 'HEAD')
            ?? throw new \RuntimeException('No commit: run the Vision tests inside a git repository, or in GitHub Actions or GitLab CI.');
        $tags = self::git('tag', '--points-at', $commit);
        return [
            'commit' => $commit,
            'tag' => $tags === null ? null : strtok($tags, "\n"),
            'branch' => self::git('branch', '--show-current'),
            'baseBranch' => null,
        ];
    }

    /** A variable of the environment, null when it is not set or empty. */
    private static function variable(string $name): ?string
    {
        $value = trim((string) getenv($name));
        return $value === '' ? null : $value;
    }

    private static function required(string $name): string
    {
        return self::variable($name) ?? throw new \RuntimeException("$name is not set: the CI gives it to every job.");
    }

    /** The answer of a git command, null when git gives nothing or fails. */
    private static function git(string ...$args): ?string
    {
        $process = proc_open(['git', ...$args], [1 => ['pipe', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes);
        if ($process === false) {
            return null;
        }
        $out = trim((string) stream_get_contents($pipes[1]));
        fclose($pipes[1]);
        return proc_close($process) === 0 && $out !== '' ? $out : null;
    }
}
