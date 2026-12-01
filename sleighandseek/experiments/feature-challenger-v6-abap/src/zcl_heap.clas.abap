CLASS zcl_heap DEFINITION PUBLIC.
  PUBLIC SECTION.
    DATA items TYPE zcl_types=>heap_items.
    METHODS push IMPORTING node TYPE i priority TYPE f cost TYPE f OPTIONAL.
    METHODS pop RETURNING VALUE(result) TYPE zcl_types=>heap_item.
    METHODS less IMPORTING a TYPE zcl_types=>heap_item b TYPE zcl_types=>heap_item RETURNING VALUE(result) TYPE abap_bool.
ENDCLASS.
CLASS zcl_heap IMPLEMENTATION.
  METHOD less.
    result = xsdbool( a-priority < b-priority OR ( a-priority = b-priority AND
      ( a-cost > b-cost OR ( a-cost = b-cost AND a-node < b-node ) ) ) ).
  ENDMETHOD.
  METHOD push.
    DATA(item) = VALUE zcl_types=>heap_item( node = node priority = priority cost = priority ).
    IF cost IS SUPPLIED. item-cost = cost. ENDIF.
    DATA(idx) = lines( items ) + 1.
    APPEND item TO items.
    WHILE idx > 1.
      DATA(p) = idx DIV 2.
      IF less( a = item b = items[ p ] ) = abap_false. EXIT. ENDIF.
      items[ idx ] = items[ p ]. idx = p.
    ENDWHILE.
    items[ idx ] = item.
  ENDMETHOD.
  METHOD pop.
    result = items[ 1 ].
    DATA(last) = items[ lines( items ) ].
    DELETE items INDEX lines( items ).
    IF items IS INITIAL. RETURN. ENDIF.
    DATA(idx) = 1.
    WHILE idx * 2 <= lines( items ).
      DATA(c) = idx * 2.
      IF c + 1 <= lines( items ) AND less( a = items[ c + 1 ] b = items[ c ] ) = abap_true. c = c + 1. ENDIF.
      IF less( a = items[ c ] b = last ) = abap_false. EXIT. ENDIF.
      items[ idx ] = items[ c ]. idx = c.
    ENDWHILE.
    items[ idx ] = last.
  ENDMETHOD.
ENDCLASS.
