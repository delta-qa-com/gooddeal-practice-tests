# Which run of the code the Vision tests test: the commit, its tag, the branch and the base branch.
#
# The SDK guesses none of them. In GitHub Actions and GitLab CI they are read in the CI's variables; on a
# workstation, in git: the commit checked out, its tag, the current branch, and no base branch.
require "open3"

module GoodDealRun
  module_function

  # The keywords commit:, tag:, branch: and base_branch: of DeltaQa::Vision.open.
  def read
    if variable("GITHUB_ACTIONS")
      ref_type = variable("GITHUB_REF_TYPE")
      ref_name = variable("GITHUB_REF_NAME")
      {
        commit: required("GITHUB_SHA"),
        tag: ref_type == "tag" ? ref_name : nil,
        branch: variable("GITHUB_HEAD_REF") || (ref_type == "branch" ? ref_name : nil),
        base_branch: variable("GITHUB_BASE_REF")
      }
    elsif variable("GITLAB_CI")
      {
        commit: required("CI_COMMIT_SHA"),
        tag: variable("CI_COMMIT_TAG"),
        branch: variable("CI_MERGE_REQUEST_SOURCE_BRANCH_NAME") || variable("CI_COMMIT_BRANCH"),
        base_branch: variable("CI_MERGE_REQUEST_TARGET_BRANCH_NAME")
      }
    else
      commit = git("rev-parse", "HEAD") or
        raise "No commit: run the Vision tests inside a git repository, or in GitHub Actions or GitLab CI."
      { commit: commit, tag: git("tag", "--points-at", commit)&.lines&.first&.strip, branch: git("branch", "--show-current"), base_branch: nil }
    end
  end

  # A variable of the environment, nil when it is not set or empty.
  def variable(name)
    value = ENV[name].to_s.strip
    value.empty? ? nil : value
  end

  def required(name)
    variable(name) or raise "#{name} is not set: the CI gives it to every job."
  end

  # The answer of a git command, nil when git gives nothing or fails.
  def git(*args)
    out, status = Open3.capture2("git", *args, err: File::NULL)
    out = out.strip
    status.success? && !out.empty? ? out : nil
  rescue SystemCallError
    nil
  end
end
