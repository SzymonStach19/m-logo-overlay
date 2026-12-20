# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 SzymonStach19
#
# Run by the Store after the install (its "check"): the renderer with the place for the logo runs and names that place. A
# failure here makes the Store take this part off again, which puts the installed renderer back. Another version of
# cluster-render than ours was made from is no failure: the installed one runs, and the app puts the logo elsewhere.
own=/var/opt/cluster-render/current
version=$(tr '{,' '\n\n' < $own/component.json | sed -n 's/^ *"version" *: *"\([^"]*\)".*/\1/p' | head -n 1)
if [ "$version" != 0.10.0 ]; then
    echo "M Logo Place is made for cluster-render 0.10.0, and this car has ${version:-none}: that one keeps running"
    exit 0
fi
i=0
while [ $i -lt 30 ]; do
    if [ "$(systemctl is-active cluster-render.service)" = inactive ]; then
        echo "the cluster renderer is not running now: the place is there when it starts"
        exit 0
    fi
    pid=$(systemctl show -p MainPID cluster-render.service)
    case $(readlink "/proc/${pid#MainPID=}/exe") in
    /var/opt/szs-logo-slot/*)
        if ./cluster-render -c $own/cluster-render.conf status 2> /dev/null | grep -q '^target badge:'; then
            echo "the M logo has its place on the cluster"
            exit 0
        fi
        ;;
    esac
    sleep 1
    i=$((i + 1))
done
echo "the cluster renderer with the place for the M logo did not come up"
exit 1
