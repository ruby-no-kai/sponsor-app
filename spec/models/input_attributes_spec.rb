# frozen_string_literal: true

require 'rails_helper'
require 'google/protobuf/timestamp_pb'

RSpec.describe InputAttributes do
  # A message of every field kind, so the spec depends on no Input of the API. It joins the generated
  # pool to reach google.protobuf.Timestamp, once per process.
  let(:message_class) do
    pool = Google::Protobuf::DescriptorPool.generated_pool
    pool.lookup('input_attributes_spec.Input')&.msgclass || define_message(pool)
  end

  def define_message(pool)
    pool.add_serialized_file(Google::Protobuf::FileDescriptorProto.encode(Google::Protobuf::FileDescriptorProto.new(
      name: 'input_attributes_spec.proto',
      package: 'input_attributes_spec',
      syntax: 'proto3',
      dependency: ['google/protobuf/timestamp.proto'],
      enum_type: [{name: 'Status', value: [{name: 'STATUS_UNSPECIFIED', number: 0}]}],
      message_type: [{
        name: 'Input',
        field: [
          {name: 'name', number: 1, type: :TYPE_STRING, label: :LABEL_OPTIONAL},
          {name: 'summary', number: 2, type: :TYPE_STRING, label: :LABEL_OPTIONAL, proto3_optional: true, oneof_index: 0},
          {name: 'capacity', number: 3, type: :TYPE_INT32, label: :LABEL_OPTIONAL, proto3_optional: true, oneof_index: 1},
          {name: 'published', number: 4, type: :TYPE_BOOL, label: :LABEL_OPTIONAL},
          {name: 'closes_at', number: 5, type: :TYPE_MESSAGE, label: :LABEL_OPTIONAL, type_name: '.google.protobuf.Timestamp'},
          {name: 'ids', number: 6, type: :TYPE_INT64, label: :LABEL_REPEATED},
          {name: 'status', number: 7, type: :TYPE_ENUM, label: :LABEL_OPTIONAL, type_name: '.input_attributes_spec.Status'},
          {name: 'child', number: 8, type: :TYPE_MESSAGE, label: :LABEL_OPTIONAL, type_name: '.input_attributes_spec.Input'},
          {name: 'children', number: 9, type: :TYPE_MESSAGE, label: :LABEL_REPEATED, type_name: '.input_attributes_spec.Input'},
        ],
        oneof_decl: [{name: '_summary'}, {name: '_capacity'}],
      }],
    )))
    pool.lookup('input_attributes_spec.Input').msgclass
  end

  describe '.slice' do
    it 'reads scalars as they are, and an unset field with presence as nil' do
      input = message_class.new(name: 'Ruby', published: false)

      expect(described_class.slice(input, :name, :published, :summary, :capacity)).to eq(
        name: 'Ruby', published: false, summary: nil, capacity: nil,
      )
    end

    it 'reads a set field with presence, even when it is the default' do
      input = message_class.new(summary: '', capacity: 0)

      expect(described_class.slice(input, :summary, :capacity)).to eq(summary: '', capacity: 0)
    end

    it 'reads a Timestamp as a Time' do
      input = message_class.new(closes_at: Google::Protobuf::Timestamp.new(seconds: 2_000_000_000))

      expect(described_class.slice(input, :closes_at)).to eq(closes_at: Time.zone.at(2_000_000_000))
      expect(described_class.slice(message_class.new, :closes_at)).to eq(closes_at: nil)
    end

    it 'reads a repeated scalar as an Array' do
      expect(described_class.slice(message_class.new(ids: [3, 1]), :ids)).to eq(ids: [3, 1])
    end

    it 'refuses fields whose attribute needs a mapping of its own' do
      expect { described_class.slice(message_class.new, :status) }
        .to raise_error(ArgumentError, 'input_attributes_spec.Input.status is a input_attributes_spec.Status')
      expect { described_class.slice(message_class.new, :child) }.to raise_error(ArgumentError, /child/)
      expect { described_class.slice(message_class.new, :children) }.to raise_error(ArgumentError, /children/)
    end

    it 'refuses a name the message lacks' do
      expect { described_class.slice(message_class.new, :nmae) }
        .to raise_error(ArgumentError, 'input_attributes_spec.Input has no field nmae')
    end
  end
end
