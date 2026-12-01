CLASS zcl_types DEFINITION PUBLIC.
  PUBLIC SECTION.
    " Infinity is supplied structurally by the Node adapter as IEEE-754 +Infinity.
    " This intentionally targets the standalone transpiler, not native SAP floats.
    CLASS-DATA inf TYPE f.
    TYPES ints TYPE STANDARD TABLE OF i WITH EMPTY KEY.
    TYPES floats TYPE STANDARD TABLE OF f WITH EMPTY KEY.
    TYPES: BEGIN OF frow, values TYPE floats, END OF frow.
    TYPES matrix TYPE STANDARD TABLE OF frow WITH EMPTY KEY.
    TYPES: BEGIN OF irow, values TYPE ints, END OF irow.
    TYPES imatrix TYPE STANDARD TABLE OF irow WITH EMPTY KEY.
    TYPES: BEGIN OF road, u TYPE i, v TYPE i, END OF road.
    TYPES roads TYPE STANDARD TABLE OF road WITH EMPTY KEY.
    TYPES: BEGIN OF edge, to TYPE i, weight TYPE f, id TYPE i, END OF edge.
    TYPES edges TYPE STANDARD TABLE OF edge WITH EMPTY KEY.
    TYPES: BEGIN OF erow, values TYPE edges, END OF erow.
    TYPES adjacency TYPE STANDARD TABLE OF erow WITH EMPTY KEY.
    TYPES: BEGIN OF raw_edge, u TYPE i, v TYPE i, weight TYPE f, END OF raw_edge.
    TYPES raw_graph TYPE STANDARD TABLE OF raw_edge WITH EMPTY KEY.
    TYPES: BEGIN OF search, distance TYPE floats, first TYPE ints, parent TYPE ints, order TYPE ints, END OF search.
    TYPES: BEGIN OF route, first TYPE i, cost TYPE f, expansions TYPE i, complete TYPE abap_bool, END OF route.
    TYPES: BEGIN OF heap_item, node TYPE i, priority TYPE f, cost TYPE f, END OF heap_item.
    TYPES heap_items TYPE STANDARD TABLE OF heap_item WITH EMPTY KEY.
    TYPES: BEGIN OF position,
      idx TYPE i, node TYPE i, in_transit TYPE abap_bool,
      frm TYPE i, to TYPE i, progress TYPE f, weight TYPE f,
      destroy_timer TYPE f, dwell TYPE f, legal_targets TYPE ints,
    END OF position.
    TYPES positions TYPE STANDARD TABLE OF position WITH EMPTY KEY.
    TYPES: BEGIN OF cargo, idx TYPE i, gifts TYPE ints, END OF cargo.
    TYPES carrying TYPE STANDARD TABLE OF cargo WITH EMPTY KEY.
    TYPES: BEGIN OF dest, gid TYPE i, node TYPE i, END OF dest.
    TYPES destinations TYPE STANDARD TABLE OF dest WITH EMPTY KEY.
    TYPES: BEGIN OF observation, tick TYPE i, score TYPE i, my TYPE positions,
      elves TYPE positions, goblins TYPE positions, carrying TYPE carrying,
    END OF observation.
    TYPES: BEGIN OF stat, side TYPE string, n_nodes TYPE i, raw TYPE raw_graph,
      t_max TYPE f, goblin_max_dwell TYPE f, slow_ticks TYPE f,
      destinations TYPE destinations,
    END OF stat.
    TYPES: BEGIN OF draft_view, n_elves TYPE i, n_goblins TYPE i, n_roadblocks TYPE i,
      gift_ids TYPE ints, carrying TYPE carrying, default_starts TYPE ints,
      goblin_starts TYPE ints, slow_tiles TYPE ints, roadblocks TYPE roads,
    END OF draft_view.
    TYPES: BEGIN OF setup, starts TYPE ints, roadblocks TYPE roads, END OF setup.
    TYPES: BEGIN OF memory, idx TYPE i, nodes TYPE ints, cargo TYPE i,
      last_progress TYPE i, target TYPE i, END OF memory.
    TYPES memories TYPE STANDARD TABLE OF memory WITH EMPTY KEY.
    TYPES: BEGIN OF mode, idx TYPE i, value TYPE string, END OF mode.
    TYPES modes TYPE STANDARD TABLE OF mode WITH EMPTY KEY.
    TYPES: BEGIN OF mapping, idx TYPE i, node TYPE i, END OF mapping.
    TYPES mappings TYPE STANDARD TABLE OF mapping WITH EMPTY KEY.
    TYPES: BEGIN OF timed, cost TYPE floats, time TYPE floats, mask TYPE ints,
      first TYPE ints, expansions TYPE i, END OF timed.
    CLASS-METHODS fs IMPORTING count TYPE i value TYPE f DEFAULT 0 RETURNING VALUE(result) TYPE floats.
    CLASS-METHODS is IMPORTING count TYPE i value TYPE i DEFAULT 0 RETURNING VALUE(result) TYPE ints.
    CLASS-METHODS endpoint IMPORTING unit TYPE position RETURNING VALUE(result) TYPE i.
    CLASS-METHODS remaining IMPORTING unit TYPE position RETURNING VALUE(result) TYPE f.
    CLASS-METHODS destination IMPORTING dests TYPE destinations gift TYPE i RETURNING VALUE(result) TYPE i.
    CLASS-METHODS gifts IMPORTING cargo TYPE carrying idx TYPE i RETURNING VALUE(result) TYPE ints.
    CLASS-METHODS last IMPORTING nodes TYPE ints offset TYPE i DEFAULT 1 fallback TYPE i DEFAULT -1 RETURNING VALUE(result) TYPE i.
    CLASS-METHODS set_mode IMPORTING idx TYPE i value TYPE string CHANGING modes TYPE modes.
ENDCLASS.
CLASS zcl_types IMPLEMENTATION.
  METHOD fs.
    DO count TIMES. APPEND value TO result. ENDDO.
  ENDMETHOD.
  METHOD is.
    DO count TIMES. APPEND value TO result. ENDDO.
  ENDMETHOD.
  METHOD endpoint.
    result = unit-node.
    IF unit-node = -1. result = unit-to. ENDIF.
  ENDMETHOD.
  METHOD remaining.
    IF unit-in_transit = abap_true. result = unit-weight - unit-progress. ENDIF.
  ENDMETHOD.
  METHOD destination.
    result = -1.
    LOOP AT dests INTO DATA(d) WHERE gid = gift. result = d-node. RETURN. ENDLOOP.
  ENDMETHOD.
  METHOD gifts.
    LOOP AT cargo INTO DATA(c) WHERE idx = idx. result = c-gifts. RETURN. ENDLOOP.
  ENDMETHOD.
  METHOD last.
    result = fallback.
    IF lines( nodes ) >= offset. result = nodes[ lines( nodes ) - offset + 1 ]. ENDIF.
  ENDMETHOD.
  METHOD set_mode.
    READ TABLE modes ASSIGNING FIELD-SYMBOL(<m>) WITH KEY idx = idx.
    IF sy-subrc = 0. <m>-value = value.
    ELSE. APPEND VALUE #( idx = idx value = value ) TO modes. ENDIF.
  ENDMETHOD.
ENDCLASS.
