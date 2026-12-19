"""Dashboard counts."""


def stats(client, headers):
    return client.get("/tasks/stats", headers=headers).json()


def test_stats_empty(client, auth_headers):
    assert stats(client, auth_headers) == {"total": 0, "pending": 0, "in_progress": 0, "completed": 0}


def test_stats_counts(client, auth_headers, make_task):
    make_task(status="To Do")
    make_task(status="To Do")
    make_task(status="In Progress")
    make_task(status="Completed")
    assert stats(client, auth_headers) == {"total": 4, "pending": 2, "in_progress": 1, "completed": 1}


def test_stats_update_after_changes(client, auth_headers, make_task):
    task = make_task(status="To Do")
    assert stats(client, auth_headers)["pending"] == 1

    client.put(f"/tasks/{task['id']}", json={"status": "In Progress"}, headers=auth_headers)
    assert stats(client, auth_headers) == {"total": 1, "pending": 0, "in_progress": 1, "completed": 0}

    client.patch(f"/tasks/{task['id']}/complete", headers=auth_headers)
    assert stats(client, auth_headers) == {"total": 1, "pending": 0, "in_progress": 0, "completed": 1}

    client.delete(f"/tasks/{task['id']}", headers=auth_headers)
    assert stats(client, auth_headers) == {"total": 0, "pending": 0, "in_progress": 0, "completed": 0}
