"""Search by title and filter by status / priority."""
import pytest


@pytest.fixture
def tasks(make_task):
    make_task(title="Buy Milk", priority="Low", status="To Do")
    make_task(title="Write report", priority="High", status="In Progress")
    make_task(title="Report bug", priority="High", status="To Do")
    make_task(title="Read book", priority="Medium", status="Completed")


def titles(res):
    return sorted(t["title"] for t in res.json())


def test_search_case_insensitive_partial(client, auth_headers, tasks):
    assert titles(client.get("/tasks?search=REPO", headers=auth_headers)) == ["Report bug", "Write report"]
    assert titles(client.get("/tasks?search=milk", headers=auth_headers)) == ["Buy Milk"]


def test_filter_by_status(client, auth_headers, tasks):
    res = client.get("/tasks", params={"status": "To Do"}, headers=auth_headers)
    assert titles(res) == ["Buy Milk", "Report bug"]


def test_filter_by_priority(client, auth_headers, tasks):
    res = client.get("/tasks", params={"priority": "High"}, headers=auth_headers)
    assert titles(res) == ["Report bug", "Write report"]


def test_combined_search_status_priority(client, auth_headers, tasks):
    params = {"search": "report", "status": "To Do", "priority": "High"}
    assert titles(client.get("/tasks", params=params, headers=auth_headers)) == ["Report bug"]


def test_no_results(client, auth_headers, tasks):
    assert client.get("/tasks?search=nothing-matches", headers=auth_headers).json() == []
    params = {"search": "milk", "priority": "High"}
    assert client.get("/tasks", params=params, headers=auth_headers).json() == []


def test_invalid_filter_value(client, auth_headers):
    assert client.get("/tasks", params={"status": "Done"}, headers=auth_headers).status_code == 422
    assert client.get("/tasks", params={"priority": "Urgent"}, headers=auth_headers).status_code == 422


def test_search_wildcards_are_literal(client, auth_headers, make_task):
    make_task(title="100% done")
    make_task(title="plain task")
    assert titles(client.get("/tasks", params={"search": "%"}, headers=auth_headers)) == ["100% done"]
    assert client.get("/tasks", params={"search": "_"}, headers=auth_headers).json() == []
