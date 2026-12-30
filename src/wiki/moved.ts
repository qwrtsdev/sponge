/** The wiki was at /learn/ until 1.11.0. Takes everybody along who comes from there, to the same page of it. */
location.replace(new URL(`../wiki/${location.search}${location.hash}`, location.href))
